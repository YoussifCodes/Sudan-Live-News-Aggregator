/* home.page.js — منطق index.html
   الجلب الأولي، التحديث التلقائي، الفلترة، وتسجيل sw.js */

import { createStore, initConnectivity } from '../store.js';
import { fetchNews, fetchTrends, fetchGdelt, getLastUpdated } from '../api.js';
import { REFRESH_INTERVAL_MS, SOURCE_TYPES } from '../config.js';
import { renderNewsList, googleNewsUrl, categoryImageUrl } from '../components/news-card.comp.js';
import { renderTrends } from '../components/trends.comp.js';
import { bindCategoryPills, bindSearch, initSourceDropdown, setActivePill } from '../components/filters.comp.js';
import { initScrollHide, updateLiveBadge } from '../components/header.comp.js';
import { initConnectivityBanner } from '../components/banners.comp.js';
import { mountInFeedAds, initAdZones } from '../components/ad-slot.comp.js';

const CATEGORY_LABELS = {
    all: 'كل التصنيفات', politics: 'سياسي', humanitarian: 'إنساني',
    economy: 'اقتصادي', sports: 'رياضي', tech: 'تقني',
};

function init() {
    const header = document.getElementById('site-header');
    const searchInput = document.getElementById('news-search-input');
    const pillsWrap = document.getElementById('category-pills');
    const feedList = document.getElementById('news-feed-list');
    const feedCount = document.getElementById('feed-count');
    const emptyState = document.getElementById('empty-feed-state');
    const resetBtn = document.getElementById('reset-filters-btn');
    const trendsStrip = document.getElementById('trends-strip');
    const liveBadge = document.querySelector('[data-live-text]');
    const sourceBtn = document.getElementById('source-filter-btn');
    const sourceMenu = document.getElementById('source-dropdown-menu');
    const sourceLabel = document.getElementById('source-filter-label');

    if (!header || !feedList) return;

    const store = createStore({ category: 'all', sourceType: 'all', query: '' });
    let newsLoaded = false;
    // شارة توفير البيانات — يُنشئها JS فقط عند اكتشاف اتصال بطيء/توفير بيانات
    function initDataSaverBadge() {
        const conn = navigator.connection || {};
        if (!conn.effectiveType && conn.saveData !== true) return; // غير مدعوم

        const liveBadge = document.querySelector('[data-live-text]')?.parentElement;
        if (!liveBadge) return;

        const badge = document.createElement('div');
        badge.id = 'data-saver-badge';
        badge.className = 'inline-flex items-center gap-xs text-on-live-surface bg-live-surface px-sm py-xs rounded-sm border border-border-subtle';
        badge.innerHTML = `
            <span class="material-symbols-outlined text-label-sm" aria-hidden="true">data_saver_on</span>
            <span data-design-text-token="label-sm" class="font-label text-label-sm">وضع توفير البيانات • <span class="ds-status"></span></span>`;
        const statusEl = badge.querySelector('.ds-status');

        const update = () => {
            const slow = conn.saveData === true || ['slow-2g', '2g', '3g'].includes(conn.effectiveType);
            if (slow && !badge.isConnected) liveBadge.insertAdjacentElement('afterend', badge);
            else if (!slow && badge.isConnected) badge.remove();
            if (statusEl) statusEl.textContent = conn.effectiveType || 'توفير بيانات';
        };
        update();
        if (conn.addEventListener) conn.addEventListener('change', update);
    }

    initConnectivity(store);
    initScrollHide(header);
    initDataSaverBadge();
    initAdZones(); // يملأ مناطق [data-ad-zone] إن كانت الإعلانات مفعّلة
    initConnectivityBanner(header);

    /* ---------- الفلترة ---------- */

    function applyFilters() {
        const { category, sourceType, query } = store.get();
        const q = query.trim().toLowerCase();
        let visible = 0;

        feedList.querySelectorAll('.news-card').forEach((card) => {
            const cat = card.getAttribute('data-category');
            const src = card.getAttribute('data-source-type');
            const match = (category === 'all' || cat === category)
                && (sourceType === 'all' || src === sourceType)
                && (!q || card.innerText.toLowerCase().includes(q));

            card.classList.toggle('hidden', !match);
            if (match) visible++;
        });

        if (feedCount) feedCount.textContent = `${visible} أخبار متاحة`;
        // لا نظهر حالة الفراغ قبل اكتمال أول جلب — أثناءها تظهر الـ skeletons
        if (emptyState) emptyState.classList.toggle('hidden', !(newsLoaded && visible === 0));
    }

    function resetFilters() {
        store.set({ category: 'all', sourceType: 'all', query: '' });
        if (searchInput) searchInput.value = '';
        if (sourceLabel) sourceLabel.textContent = SOURCE_TYPES.all;
        const pills = pillsWrap ? Array.from(pillsWrap.querySelectorAll('.category-pill')) : [];
        if (pills[0]) setActivePill(pills, pills[0]);
        if (sourceDropdown) sourceDropdown.setValue('all', SOURCE_TYPES.all);
        applyFilters();
    }

    /* ---------- ربط عناصر التحكم ---------- */

    let sourceDropdown = null;
    if (pillsWrap) {
        bindCategoryPills(pillsWrap, (id) => {
            store.set({ category: id });
            applyFilters();
        });
    }

    if (sourceBtn && sourceMenu && sourceLabel) {
        sourceDropdown = initSourceDropdown({
            btn: sourceBtn, menu: sourceMenu, labelEl: sourceLabel,
            options: SOURCE_TYPES, current: 'all',
            onSelect: (value, label) => {
                store.set({ sourceType: value });
                sourceDropdown.setValue(value, label);
                applyFilters();
            },
        });
    }

    if (searchInput) {
        bindSearch(searchInput, (q) => {
            store.set({ query: q });
            applyFilters();
        });
    }

    function bindTrendCards() {
        document.querySelectorAll('#trends-strip .trend-card, .trend-card').forEach((card) => {
            if (card.dataset.bound) return;
            card.dataset.bound = '1';
            card.addEventListener('click', () => {
                const q = card.getAttribute('data-trend-query') || '';
                if (searchInput) searchInput.value = q;
                store.set({ query: q });
                applyFilters();
            });
        });
    }
    bindTrendCards();

    if (resetBtn) resetBtn.addEventListener('click', resetFilters);

    // إصلاح روابط "المصدر الأصلي" الرمزية (#story-N) في البطاقات الثابتة
    function fixStaticSourceLinks() {
        feedList.querySelectorAll('.news-card a[href^="#"]').forEach((a) => {
            const title = a.closest('.news-card')?.querySelector('h3')?.textContent?.trim() || '';
            a.setAttribute('href', googleNewsUrl(title));
            a.setAttribute('target', '_blank');
            a.setAttribute('rel', 'noopener noreferrer');
        });
    }
    fixStaticSourceLinks();

    // إسناد صورة التصنيف للبطاقات الثابتة
    feedList.querySelectorAll('.news-card').forEach((card) => {
        const img = card.querySelector('img');
        if (img) img.setAttribute('src', categoryImageUrl(card.getAttribute('data-category')));
    });

    /* ---------- جلب البيانات ---------- */

    async function loadTrends() {
        const { data } = await fetchTrends();
        if (trendsStrip && Array.isArray(data) && data.length) {
            renderTrends(data, trendsStrip);
            bindTrendCards();
        }
    }

    async function loadNews() {
        const { data, source } = await fetchNews();
        // نرسم أي بيانات حقيقية (api/data/cache) — الـ mock فقط يُبقي المحتوى الثابت الأغنى
        if (source !== 'mock' && Array.isArray(data) && data.length) {
            renderNewsList(feedList, data);
            mountInFeedAds(feedList); // زراعة إعلان بعد كل 5 بطاقات
        } else {
            feedList.innerHTML = ''; // لا بيانات — أزل الـ skeletons ودع حالة الفراغ تظهر
        }
        newsLoaded = true;
        applyFilters();
        updateLiveBadge(liveBadge, new Date(getLastUpdated()));

        // تحديث خلفي من GDELT (بطيء) — يستبدل القائمة عند نجاحه
        fetchGdelt().then((items) => {
            if (items && items.length) {
                renderNewsList(feedList, items);
                mountInFeedAds(feedList);
                applyFilters();
                updateLiveBadge(liveBadge, new Date(getLastUpdated()));
            }
        }).catch(() => { });
    }

    loadTrends();
    loadNews();

    // تحديث تلقائي كل REFRESH_INTERVAL_MS
    setInterval(() => { loadTrends(); loadNews(); }, REFRESH_INTERVAL_MS);

    // تحديث مؤشر "محدّث منذ" كل دقيقة
    setInterval(() => updateLiveBadge(liveBadge, new Date(getLastUpdated())), 60 * 1000);

    /* ---------- تسجيل Service Worker ---------- */

    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('sw.js').catch(() => { });
        });
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
