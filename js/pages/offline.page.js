/* offline.page.js — صفحة أوفلاين: تعرض آخر الأخبار المحفوظة في localStorage */

import { renderNewsList } from '../components/news-card.comp.js';
import { timeAgo } from '../utils/time.util.js';

const CACHE_KEY = 'slna-news-cache';
const feed = document.getElementById('cached-feed-list');
const countEl = document.getElementById('cached-count');

function showEmpty() {
    if (feed) {
        feed.innerHTML = `
            <div class="bg-surface-card border border-border-subtle rounded-lg p-xl text-center flex flex-col items-center gap-sm">
                <span class="material-symbols-outlined text-headline-lg text-text-tertiary" aria-hidden="true">cloud_off</span>
                <p class="font-body text-body-md text-text-secondary">لا توجد نسخة محفوظة بعد — اتصل بالإنترنت مرة واحدة لجلب الأخبار.</p>
            </div>`;
    }
    if (countEl) countEl.textContent = '٠';
}

function load() {
    if (!feed) return;
    try {
        const raw = localStorage.getItem(CACHE_KEY);
        if (!raw) { showEmpty(); return; }
        const { data, ts } = JSON.parse(raw);
        if (!Array.isArray(data) || !data.length) { showEmpty(); return; }

        renderNewsList(feed, data.slice(0, 20));
        // حوّل البطاقات لصيغة .cached-card حتى تعمل حبوب التصنيف الموجودة
        feed.querySelectorAll('.news-card').forEach((card) => card.classList.add('cached-card'));
        if (countEl) {
            countEl.textContent = `${data.length} محفوظة • ${timeAgo(ts)}`;
        }
    } catch (e) {
        showEmpty();
    }
}

load();
