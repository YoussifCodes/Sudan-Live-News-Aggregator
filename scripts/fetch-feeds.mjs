/* fetch-feeds.mjs — يجلب الأخبار من خلاصات RSS ويكتب data/news.json
   يعمل على GitHub Actions كل 30 دقيقة (أو يدوياً).
   لتحديث المصادر: عدّل مصفوفة FEEDS أدناه — كل مصدر:
   { name, url (رابط RSS), sourceType: 'verified'|'telegram' } */

import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'data');
const OUT_FILE = join(OUT_DIR, 'news.json');

/* ---------- المصادر ---------- */
/* ملاحظة: تحقق من روابط RSS الصحيحة لكل مصدر before الاعتماد عليها */
const FEEDS = [
    { name: 'دبنجا', url: 'https://www.dabangasudan.org/en/feed', sourceType: 'verified' },
    { name: 'النيلين', url: 'https://alnilin.com/?feed=rss2', sourceType: 'verified' },
    { name: 'فيتو جيت', url: 'https://www.vetogate.com/rss.xml', sourceType: 'verified' },
    { name: 'شروق نيوز', url: 'https://shorouknews.com/rss', sourceType: 'verified' },
    { name: 'الجزيرة', url: 'https://www.aljazeera.com/xml/rss/all.xml', sourceType: 'verified' },
    // أضف هنا خلاصات سودانية أخرى أو قنوات تيليجرام:
    // { name: 'سودان تربيون', url: 'https://example.com/feed', sourceType: 'verified' },
    // { name: 'قناة أخبار الخرطوم', url: 'https://t.me/s/channelname', sourceType: 'telegram' },
];

const PER_FEED_LIMIT = 15;
const TOTAL_LIMIT = 60;

/* فلتر الصلة بالسودان — يُسقط الأخبار غير المرتبطة حتى من المصادر العامة */
const SUDAN_RE = /sudan|سودان|خرطوم|دارفور|كردفان|الجزيرة|أدري|ادري|بورتسودان|دنقلا|مدني|أم درمان|ام درمان|الأبيض|الابيض|نيالا|الجنينة|فاشر|كوستي|الرهد|القضارف|بحر الغراب|نهر النيل/i;

/* ---------- تصنيف تلقائي بالكلمات المفتاحية ---------- */
const CATEGORY_KEYWORDS = {
    politics: ['سياس', 'حرب', 'حكوم', 'انتخاب', 'رئيس', 'وزير', 'قمة', 'مفاوض', 'أمن', 'جيش', 'قوات'],
    humanitarian: ['إنسان', 'لاجئ', 'مساعد', 'غذاء', 'نزوح', 'أزمة', 'إغاث', 'صحة', 'مستشفى', 'وباء', 'مياه'],
    economy: ['اقتصاد', 'جنيه', 'أسواق', 'نفط', 'تجارة', 'بنك', 'عملة', 'تضخم', 'فائض', 'عجز'],
    sports: ['كرة', 'منتخب', 'رياض', 'مباراة', 'دوري', 'بطولة', 'أهداف', 'لاعب'],
    tech: ['تقنية', 'إنترنت', 'اتصالات', 'رقمي', 'تطبيق', 'ذكاء اصطناعي', 'هاتف', 'شبكة'],
};

function categorize(text) {
    let best = 'politics';
    let bestScore = 0;
    for (const [cat, words] of Object.entries(CATEGORY_KEYWORDS)) {
        const score = words.reduce((n, w) => n + (text.includes(w) ? 1 : 0), 0);
        if (score > bestScore) { bestScore = score; best = cat; }
    }
    return bestScore > 0 ? best : 'politics';
}

/* ---------- تحليل RSS مبسّط ---------- */
function decodeEntities(s) {
    return String(s || '')
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
        .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ');
}

function stripHtml(s) {
    return decodeEntities(s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function tag(block, name) {
    const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i'));
    return m ? m[1].trim() : '';
}

function parseRSS(xml) {
    const items = [];
    const itemBlocks = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
    for (const b of itemBlocks) {
        const title = stripHtml(tag(b, 'title'));
        const link = stripHtml(tag(b, 'link')) || (tag(b, 'link').match(/href="([^"]+)"/) || [])[1] || '';
        const pub = tag(b, 'pubDate') || tag(b, 'dc:date') || tag(b, 'published');
        const desc = stripHtml(tag(b, 'description') || tag(b, 'content:encoded') || tag(b, 'summary'));
        if (!title || !link) continue;
        items.push({
            title: title.slice(0, 300),
            summary: desc.slice(0, 400),
            url: link,
            publishedAt: pub ? new Date(pub).getTime() || Date.now() : Date.now(),
        });
    }
    // بعض الخلاصات تستخدم <entry> (Atom)
    if (!items.length) {
        const entries = xml.match(/<entry[\s\S]*?<\/entry>/gi) || [];
        for (const b of entries) {
            const title = stripHtml(tag(b, 'title'));
            const link = (tag(b, 'link').match(/href="([^"]+)"/) || [])[1] || '';
            const updated = tag(b, 'updated') || tag(b, 'published');
            const desc = stripHtml(tag(b, 'content') || tag(b, 'summary'));
            if (!title || !link) continue;
            items.push({
                title: title.slice(0, 300), summary: desc.slice(0, 400), url: link,
                publishedAt: updated ? new Date(updated).getTime() || Date.now() : Date.now(),
            });
        }
    }
    return items;
}

/* ---------- الجمع ---------- */
async function main() {
    const all = [];
    let okFeeds = 0;

    for (const feed of FEEDS) {
        try {
            const res = await fetch(feed.url, {
                headers: { 'User-Agent': 'SudanLiveNewsBot/1.0 (+https://github.com)' },
                signal: AbortSignal.timeout(15000),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const xml = await res.text();
            const items = parseRSS(xml)
                .filter((it) => SUDAN_RE.test(`${it.title} ${it.summary}`))
                .slice(0, PER_FEED_LIMIT);
            items.forEach((it, i) => all.push({
                id: `${feed.name}-${i}-${it.publishedAt}`,
                ...it,
                source: feed.name,
                sourceType: feed.sourceType,
                category: categorize(`${it.title} ${it.summary}`),
                mergedCount: 1,
                channelType: 'news',
            }));
            okFeeds++;
            console.log(`✓ ${feed.name}: ${items.length} items`);
        } catch (err) {
            console.log(`✗ ${feed.name}: ${err.message}`);
        }
    }

    all.sort((a, b) => b.publishedAt - a.publishedAt);
    const payload = {
        generatedAt: Date.now(),
        feedsOk: okFeeds,
        feedsTotal: FEEDS.length,
        items: all.slice(0, TOTAL_LIMIT),
    };

    await mkdir(OUT_DIR, { recursive: true });
    await writeFile(OUT_FILE, JSON.stringify(payload, null, 2), 'utf8');
    console.log(`Wrote ${payload.items.length} items → data/news.json`);
}

main().catch((e) => { console.error(e); process.exit(1); });
