/* api.js — جلب البيانات من الخادم (/api/news, /api/trends) + التخزين في localStorage
   عند فشل الشبكة: يعرض آخر نسخة مخزنة، ثم بيانات تجريبية كملاذ أخير */

import { API_BASE, ENDPOINTS, CACHE_KEYS } from './config.js';

/* ---------- بيانات تجريبية احتياطية (تُستخدم فقط عند غياب API والكاش) ---------- */

const MOCK_NEWS = [
    {
        id: 'm1', title: 'اجتماع طارئ في بورتسودان لتنسيق تدفق القوافل الإنسانية عبر معبر أدري الحدودي',
        summary: 'بحثت مفوضية العون الإنساني مع وكالات الأمم المتحدة آليات تسريع وصول الإمدادات الطبية والغذائية إلى ولايات دارفور وكردفان قبل ذروة موسم الأمطار.',
        source: 'سودان تربيون', sourceType: 'verified', category: 'humanitarian',
        channelType: 'news', publishedAt: Date.now() - 12 * 60e3, mergedCount: 3, url: '#',
    },
    {
        id: 'm2', title: 'شهود عيان يبلغون عن تحركات ميدانية متقطعة في المحور الشرقي لولاية الجزيرة',
        summary: 'أفادت مصادر محلية على منصات التواصل بعودة الهدوء الحذر إلى عدة قرى شرق مدني وسط انقطاع متكرر في شبكات الاتصال الأرضية والمحمولة.',
        source: 'قناة أخبار الخرطوم', sourceType: 'telegram', category: 'politics',
        channelType: 'field', publishedAt: Date.now() - 24 * 60e3, mergedCount: 2, url: '#',
    },
    {
        id: 'm3', title: 'وزارة الاتصالات تعلن حزمة إصلاحات طارئة لتقوية البنية التحتية للإنترنت في الولايات',
        summary: 'تشمل الخطة ترقية محطات البث في المدن الكبرى وتوفير باقات بيانات منخفضة التكلفة للأسر ومكاتب الأعمال خلال المرحلة المقبلة.',
        source: 'بوصلة التقنية', sourceType: 'verified', category: 'tech',
        channelType: 'news', publishedAt: Date.now() - 40 * 60e3, mergedCount: 1, url: '#',
    },
    {
        id: 'm4', title: 'المنتخب السوداني يختتم معسكره الإعدادي قبل المواجهة الحاسمة في التصفيات القارية',
        summary: 'أدى صقور الجديان حصتهم التدريبية الأخيرة بصفوف مكتملة وسط تفاؤل الجهاز الفني بتحقيق نتيجة إيجابية تعزز حظوظ التأهل.',
        source: 'الصدى الرياضي', sourceType: 'verified', category: 'sports',
        channelType: 'news', publishedAt: Date.now() - 2 * 3600e3, mergedCount: 3, url: '#',
    },
];

const MOCK_TRENDS = [
    { rank: 1, query: 'الجزيرة', platform: 'Google Trends' },
    { rank: 2, query: 'معبر أدري', platform: 'YouTube' },
    { rank: 3, query: 'الجنيه', platform: 'Telegram' },
    { rank: 4, query: 'القضارف', platform: 'Reddit' },
    { rank: 5, query: 'المنتخب', platform: 'Google Trends' },
];

const MOCK_SOURCES = [
    { id: 'sudan-tribune', name: 'سودان تربيون', type: 'verified' },
    { id: 'telegram-public', name: 'قنوات تيليجرام العامة', type: 'telegram' },
];

/* ---------- GDELT: API حقيقي مجاني بدون مفتاح (CORS-enabled) ---------- */

const GDELT_URL = 'https://api.gdeltproject.org/api/v2/doc/doc'
    + '?query=sudan&mode=artlist&maxrecords=75&format=json&sort=hybridrel';

const CATEGORY_KEYWORDS = {
    politics: ['سياس', 'حرب', 'حكوم', 'انتخاب', 'رئيس', 'وزير', 'قمة', 'مفاوض', 'أمن', 'جيش', 'قوات', 'conflict', 'government', 'military', 'ceasefire'],
    humanitarian: ['إنسان', 'لاجئ', 'مساعد', 'غذاء', 'نزوح', 'أزمة', 'إغاث', 'صحة', 'مستشفى', 'وباء', 'مياه', 'humanitarian', 'refugee', 'aid', 'famine'],
    economy: ['اقتصاد', 'جنيه', 'أسواق', 'نفط', 'تجارة', 'بنك', 'عملة', 'تضخم', 'فائض', 'عجز', 'economy', 'oil', 'currency', 'market'],
    sports: ['كرة', 'منتخب', 'رياض', 'مباراة', 'دوري', 'بطولة', 'أهداف', 'لاعب', 'football', 'match', 'sport'],
    tech: ['تقنية', 'إنترنت', 'اتصالات', 'رقمي', 'تطبيق', 'ذكاء اصطناعي', 'هاتف', 'شبكة', 'internet', 'telecom'],
};

function categorize(text) {
    const t = (text || '').toLowerCase();
    let best = 'politics';
    let bestScore = 0;
    for (const [cat, words] of Object.entries(CATEGORY_KEYWORDS)) {
        const score = words.reduce((n, w) => n + (t.includes(w) ? 1 : 0), 0);
        if (score > bestScore) { bestScore = score; best = cat; }
    }
    return bestScore > 0 ? best : 'politics';
}

function normalizeGdelt(payload) {
    const articles = payload && payload.articles;
    if (!Array.isArray(articles)) return null;
    return articles.map((a, i) => {
        const title = a.title || '';
        const seen = a.seendate ? new Date(a.seendate).getTime() : Date.now();
        return {
            id: `gdelt-${i}-${seen}`,
            title,
            summary: a.domain ? `عبر ${a.domain}` : '',
            url: a.url || '#',
            image: a.socialimage || '',
            source: a.domain || 'GDELT',
            sourceType: 'verified',
            category: categorize(`${title} ${a.domain || ''}`),
            publishedAt: Number.isNaN(seen) ? Date.now() : seen,
            mergedCount: 1,
            channelType: 'news',
        };
    });
}

/** جلب من GDELT مباشرة — يعيد null عند الفشل (rate limit/شبكة) */
async function fetchGdelt() {
    try {
        const res = await fetch(GDELT_URL, {
            headers: { 'Accept': 'application/json' },
            signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) return null;
        const items = normalizeGdelt(await res.json());
        if (!items || !items.length) return null;
        writeCache(CACHE_KEYS.news, items);
        markUpdated();
        return items;
    } catch (e) {
        return null;
    }
}

/* ---------- أدوات التخزين ---------- */

function readCache(key) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && parsed.data ? parsed : null;
    } catch (e) {
        return null;
    }
}

function writeCache(key, payload) {
    try {
        localStorage.setItem(key, JSON.stringify({ data: payload, savedAt: Date.now() }));
    } catch (e) { /* مساحة ممتلئة — تجاهل */ }
}

function markUpdated() {
    try {
        localStorage.setItem(CACHE_KEYS.lastUpdated, String(Date.now()));
    } catch (e) { }
}

/* ---------- الجلب ---------- */

async function fetchJSON(path, cacheKey, mock, dataPath = null, extraSource = null) {
    try {
        const res = await fetch(`${API_BASE}${path}`, {
            headers: { 'Accept': 'application/json' },
            signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        writeCache(cacheKey, data);
        markUpdated();
        return { data, source: 'api' };
    } catch (err) {
        // مصدر إضافي (مثل GDELT) قبل ملف البيانات الثابت
        if (extraSource) {
            const items = await extraSource();
            if (items && items.length) return { data: items, source: 'gdelt' };
        }
        // لا يوجد backend؟ جرّب ملف البيانات الثابت الذي يولّده GitHub Actions
        if (dataPath) {
            try {
                const res = await fetch(dataPath, { signal: AbortSignal.timeout(8000) });
                if (res.ok) {
                    const payload = await res.json();
                    const items = Array.isArray(payload) ? payload : payload.items;
                    if (Array.isArray(items) && items.length) {
                        writeCache(cacheKey, items);
                        markUpdated();
                        return { data: items, source: 'data' };
                    }
                }
            } catch (e2) { /* تجاهل — نكمل للتخزين/الـ mock */ }
        }
        const cached = readCache(cacheKey);
        if (cached) return { data: cached.data, source: 'cache' };
        return { data: mock, source: 'mock' };
    }
}

/** آخر وقت تحديث ناجح (من الكاش أو الآن عند استخدام mock) */
export function getLastUpdated() {
    try {
        const t = Number(localStorage.getItem(CACHE_KEYS.lastUpdated));
        return t || Date.now();
    } catch (e) {
        return Date.now();
    }
}

export function fetchNews() {
    return fetchJSON(ENDPOINTS.news, CACHE_KEYS.news, MOCK_NEWS, 'data/news.json', fetchGdelt);
}

export function fetchTrends() {
    return fetchJSON(ENDPOINTS.trends, CACHE_KEYS.trends, MOCK_TRENDS, 'data/trends.json');
}

export function fetchSources() {
    return fetchJSON(ENDPOINTS.sources, 'slna-sources-cache', MOCK_SOURCES, 'data/sources.json');
}
