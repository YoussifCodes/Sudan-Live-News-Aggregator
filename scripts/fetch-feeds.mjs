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
];

/* ---------- قنوات تيليجرام العامة (عبر t.me/s العامة — بدون API) ---------- */
const TELEGRAM_CHANNELS = [
    // { name: 'اسم القناة', handle: 'channelname', channelType: 'news' | 'field' },
    // مثال: { name: 'قناة أخبار الخرطوم', handle: 'sudannews', channelType: 'field' },
];

/* ---------- قنوات يوتيوب (RSS رسمي — يحتاج channel_id) ---------- */
const YOUTUBE_CHANNELS = [
    // { name: 'اسم القناة', channelId: 'UCxxxxxxx', sourceType: 'verified' },
];

const PER_FEED_LIMIT = 15;
const TOTAL_LIMIT = 60;

/* فلتر الصلة بالسودان — يُسقط الأخبار غير المرتبطة حتى من المصادر العامة */
const SUDAN_RE = /sudan|سودان|خرطوم|دارفور|كردفان|الجزيرة|أدري|ادري|بورتسودان|دنقلا|مدني|أم درمان|ام درمان|الأبيض|الابيض|نيالا|الجنينة|فاشر|كوستي|الرهد|القضارف|بحر الغراب|نهر النيل/i;

/* ---------- تصنيف تلقائي بالكلمات المفتاحية ---------- */
const CATEGORY_KEYWORDS = {
    politics: ['سياس', 'حرب', 'حكوم', 'انتخاب', 'رئيس', 'وزير', 'قمة', 'مفاوض', 'أمن', 'جيش', 'قوات', 'conflict', 'government', 'military', 'ceasefire', 'war', 'president', 'minister'],
    humanitarian: ['إنسان', 'لاجئ', 'مساعد', 'غذاء', 'نزوح', 'أزمة', 'إغاث', 'صحة', 'مستشفى', 'وباء', 'مياه', 'humanitarian', 'refugee', 'aid', 'famine', 'health', 'disease', 'malaria', 'dengue'],
    economy: ['اقتصاد', 'جنيه', 'أسواق', 'نفط', 'تجارة', 'بنك', 'عملة', 'تضخم', 'فائض', 'عجز', 'economy', 'oil', 'currency', 'market', 'price', 'export', 'trade'],
    sports: ['كرة', 'منتخب', 'رياض', 'مباراة', 'دوري', 'بطولة', 'أهداف', 'لاعب', 'football', 'match', 'sport', 'cup'],
    tech: ['تقنية', 'إنترنت', 'اتصالات', 'رقمي', 'تطبيق', 'ذكاء اصطناعي', 'هاتف', 'شبكة', 'internet', 'telecom', 'digital'],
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

/* ---------- جلب تيليجرام (t.me/s/ — صفحة عامة قابلة للسحب) ---------- */
async function fetchTelegramPosts(channel) {
    const res = await fetch(`https://t.me/s/${channel.handle}`, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SudanLiveNewsBot/1.0)' },
        signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();

    const posts = [];
    // كل منشور: نص + وقت نسبي/مطلق
    const blocks = html.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>[\s\S]*?<\/div>/g) || [];
    const times = [...html.matchAll(/<time datetime="([^"]+)"/g)].map((m) => m[1]);
    for (let i = 0; i < Math.min(blocks.length, PER_FEED_LIMIT); i++) {
        const text = stripHtml(blocks[i]);
        if (!text || text.length < 15) continue;
        posts.push({
            title: text.slice(0, 140),
            summary: text.slice(0, 400),
            url: `https://t.me/${channel.handle}`,
            publishedAt: times[i] ? new Date(times[i]).getTime() || Date.now() : Date.now(),
        });
    }
    return posts;
}

/* ---------- جلب يوتيوب (RSS Atom رسمي) ---------- */
function youtubeFeedUrl(channelId) {
    return `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;
}

/* ---------- اشتقاق الترندات من تكرار الكلمات ---------- */
const STOPWORDS = new Set(('في من على إلى عن أن إن كان كانت هو هي هذا هذه ذلك تلك مع أو لكن قد لقد وقد تم يتم بعد قبل كل بعض أي عند لدى حيث منذ الذي التي الذين بما أن the a an and or of to in on for with at by from as is are was were be been has have had will would can could not no but it its this that these those they their them he she we you i face people first appeared post said says new day year also more most other some such only over under between during after again further then once here there when where why how all any both each few more most own same so than too very'.split(' ')));

function extractTrends(items, limit = 5) {
    const freq = new Map();   // عبارات (kلمتان)
    const freq1 = new Map();  // كلمات مفردة — احتياط
    const docFreq = new Map();
    for (const it of items) {
        const text = `${it.title}`.toLowerCase();
        const words = (text.match(/[\u0600-\u06FFa-zA-Z]{3,}/g) || []).filter((w) => !STOPWORDS.has(w));
        const phrases = new Set();
        for (let i = 0; i < words.length - 1; i++) {
            phrases.add(`${words[i]} ${words[i + 1]}`);
        }
        const seen1 = new Set();
        for (const w of words) {
            if (seen1.has(w)) continue;
            seen1.add(w);
            freq1.set(w, (freq1.get(w) || 0) + 1);
        }
        for (const p of phrases) {
            freq.set(p, (freq.get(p) || 0) + 1);
            docFreq.set(p, (docFreq.get(p) || 0) + 1);
        }
    }
    const boilerplate = items.length * 0.6;
    const out = [...freq.entries()]
        .filter(([w, c]) => c >= 2 && docFreq.get(w) <= boilerplate)
        .sort((a, b) => b[1] - a[1])
        .map(([query]) => query);
    // إذا لم تكفِ العبارات — أضف أهم الكلمات المفردة
    if (out.length < limit) {
        const used = new Set(out);
        const singles = [...freq1.entries()]
            .filter(([w, c]) => c >= 2 && !used.has(w))
            .sort((a, b) => b[1] - a[1])
            .map(([w]) => w);
        out.push(...singles);
    }
    return out.slice(0, limit).map((query, i) => ({ rank: i + 1, query, platform: 'Sudan Live' }));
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

    /* قنوات تيليجرام */
    for (const ch of TELEGRAM_CHANNELS) {
        try {
            const posts = await fetchTelegramPosts(ch);
            posts.slice(0, PER_FEED_LIMIT).forEach((p, i) => all.push({
                id: `tg-${ch.handle}-${i}-${p.publishedAt}`,
                ...p,
                source: ch.name,
                sourceType: 'telegram',
                category: categorize(`${p.title} ${p.summary}`),
                mergedCount: 1,
                channelType: ch.channelType || 'news',
            }));
            okFeeds++;
            console.log(`✓ تيليجرام/${ch.handle}: ${posts.length} posts`);
        } catch (err) {
            console.log(`✗ تيليجرام/${ch.handle}: ${err.message}`);
        }
    }

    /* قنوات يوتيوب */
    for (const ch of YOUTUBE_CHANNELS) {
        try {
            const res = await fetch(youtubeFeedUrl(ch.channelId), {
                headers: { 'User-Agent': 'SudanLiveNewsBot/1.0' },
                signal: AbortSignal.timeout(15000),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const items = parseRSS(await res.text()).slice(0, PER_FEED_LIMIT);
            items.forEach((it, i) => all.push({
                id: `yt-${ch.channelId}-${i}-${it.publishedAt}`,
                ...it,
                source: ch.name,
                sourceType: ch.sourceType || 'verified',
                category: categorize(`${it.title} ${it.summary}`),
                mergedCount: 1,
                channelType: 'news',
            }));
            okFeeds++;
            console.log(`✓ يوتيوب/${ch.name}: ${items.length} items`);
        } catch (err) {
            console.log(`✗ يوتيوب/${ch.name}: ${err.message}`);
        }
    }

    all.sort((a, b) => b.publishedAt - a.publishedAt);
    const items = all.slice(0, TOTAL_LIMIT);
    const payload = {
        generatedAt: Date.now(),
        feedsOk: okFeeds,
        feedsTotal: FEEDS.length,
        items,
    };
    const trends = extractTrends(items);

    await mkdir(OUT_DIR, { recursive: true });
    await writeFile(OUT_FILE, JSON.stringify(payload, null, 2), 'utf8');
    await writeFile(join(OUT_DIR, 'trends.json'), JSON.stringify({ generatedAt: Date.now(), trends }, null, 2), 'utf8');
    console.log(`Wrote ${items.length} items → data/news.json + ${trends.length} trends → data/trends.json`);
}

main().catch((e) => { console.error(e); process.exit(1); });
