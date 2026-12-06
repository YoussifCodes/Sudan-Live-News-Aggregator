/* news-card.comp.js — بناء بطاقة الخبر (العنوان، ملخص سطرين، وسم المصدر، شارة الأخبار المدمجة، رابط الأصل) */

import { escapeHtml, cleanSummary, cleanText } from '../utils/sanitize.util.js';
import { timeAgo } from '../utils/time.util.js';
import { CATEGORIES } from '../config.js';

function sourceChip(item) {
    if (item.sourceType === 'telegram') {
        return `
            <a href="source.html" data-component-id="chip-source-telegram" data-component-type="chip"
                data-component-variant="assist" title="عرض أخبار هذا المصدر"
                class="inline-flex items-center gap-xs px-sm py-xs rounded-sm bg-warning-surface text-on-warning-surface border border-warning-border whitespace-nowrap hover:border-primary">
                <span class="material-symbols-outlined text-label-sm" aria-hidden="true">warning</span>
                <span data-design-text-token="label-sm" class="font-label text-label-sm">${cleanText(item.source)} • تيليغرام</span>
            </a>`;
    }
    return `
        <span data-component-id="chip-source-verified" data-component-type="chip" data-component-variant="assist"
            class="inline-flex items-center gap-xs px-sm py-xs rounded-sm bg-primary-container text-on-primary-container whitespace-nowrap">
            <span class="material-symbols-outlined text-label-sm" style="font-variation-settings: 'FILL' 1;" aria-hidden="true">verified</span>
            <span data-design-text-token="label-sm" class="font-label text-label-sm">${cleanText(item.source)}</span>
        </span>`;
}

/**
 * @param {Object} item — خبر من الـ API
 * @returns {HTMLElement} عنصر article جاهز للإدراج
 */
export function renderNewsCard(item) {
    const article = document.createElement('article');
    article.className = 'news-card bg-surface-card border border-border-subtle rounded-lg p-lg flex flex-col gap-sm';
    article.setAttribute('data-category', item.category || 'all');
    article.setAttribute('data-source-type', item.sourceType || 'verified');
    article.setAttribute('data-component-id', 'card-outlined');
    article.setAttribute('data-component-type', 'card');
    article.setAttribute('data-component-variant', 'outlined');

    const merged = item.mergedCount && item.mergedCount > 1
        ? `<span data-design-text-token="label-sm" class="font-label text-label-sm text-primary bg-primary-container px-sm py-xs rounded-sm tabular-nums">+${item.mergedCount - 1} مصادر أخرى</span>`
        : '';

    const imgSrc = item.image || categoryImageUrl(item.category);

    const url = sourceUrl(item);
    const isTelegram = /t\.me|telegram/i.test(url);

    article.innerHTML = `
        <img src="${escapeHtml(imgSrc)}" alt="" loading="lazy"
            onerror="this.onerror=null;this.src='assets/img/placeholder.svg'"
            class="w-full h-44 object-cover rounded-md border border-border-subtle bg-surface-muted">
        <header class="flex items-center justify-between gap-sm">
            ${sourceChip(item)}
            <span data-design-text-token="label-sm" class="font-label text-label-sm text-text-tertiary tabular-nums">${timeAgo(item.publishedAt || item.published_at || Date.now())}</span>
        </header>
        <h3 data-design-text-token="headline-md" class="font-headline text-headline-md text-on-surface text-balance">${cleanText(item.title)}</h3>
        <p data-design-text-token="body-md" class="font-body text-body-md text-text-secondary line-clamp-2 text-pretty">${cleanSummary(item.summary || item.description || '', 160)}</p>
        <footer class="flex items-center justify-between gap-sm pt-sm border-t border-border-subtle">
            ${merged}
            <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer"
                class="inline-flex items-center gap-xs font-label text-label-md text-primary hover:underline">
                <span data-design-text-token="label-md">${isTelegram ? 'فتح في تيليجرام ↗' : 'المصدر الأصلي ↗'}</span>
            </a>
        </footer>`;

    return article;
}

/** بناء قائمة كاملة من الأخبار داخل حاوية */
export function renderNewsList(container, items) {
    container.innerHTML = '';
    const frag = document.createDocumentFragment();
    items.forEach((item) => frag.appendChild(renderNewsCard(item)));
    container.appendChild(frag);
}

function categoryLabel(id) {
    const c = CATEGORIES.find((x) => x.id === id);
    return c ? c.label : '';
}

/** رابط بديل دائم: بحث Google News بالعربية عن عنوان الخبر */
export function googleNewsUrl(query) {
    return `https://news.google.com/search?q=${encodeURIComponent(query || '')}&hl=ar&gl=SD&ceid=SD:ar`;
}

/** صورة افتراضية حسب التصنيف — SVG خفيف محلي لكل فئة */
const CATEGORY_IMAGES = {
    politics: 'assets/img/category-politics.svg',
    humanitarian: 'assets/img/category-humanitarian.svg',
    economy: 'assets/img/category-economy.svg',
    sports: 'assets/img/category-sports.svg',
    tech: 'assets/img/category-tech.svg',
};

export function categoryImageUrl(category) {
    return CATEGORY_IMAGES[category] || 'assets/img/placeholder.svg';
}

/** رابط المصدر الأصلي: رابط حقيقي إن وُجد، وإلا بحث Google News */
function sourceUrl(item) {
    const u = item.url || '';
    if (/^https?:\/\//i.test(u)) return u;
    return googleNewsUrl(item.title || '');
}

function timeHM(date) {
    const d = new Date(date || Date.now());
    return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
}

/**
 * بطاقة منشور تيليجرام لصفحة source.html (الخط الزمني)
 * @param {Object} item
 * @returns {HTMLElement}
 */
export function renderTelegramPost(item) {
    const article = document.createElement('article');
    article.className = 'telegram-post relative bg-surface-card border border-border-subtle rounded-lg p-lg flex flex-col gap-sm';
    article.setAttribute('data-channel-type', item.channelType || 'field');
    article.setAttribute('data-component-id', 'card-outlined');
    article.setAttribute('data-component-type', 'card');
    article.setAttribute('data-component-variant', 'outlined');

    const cat = item.category && item.category !== 'all' ? categoryLabel(item.category) : '';
    const url = sourceUrl(item);
    const isTelegram = /t\.me|telegram/i.test(url);
    const imgSrc = item.image || categoryImageUrl(item.category);

    article.innerHTML = `
        <span class="absolute -right-[23px] top-6 w-3 h-3 rounded-full bg-primary border-2 border-surface" aria-hidden="true"></span>
        <img src="${escapeHtml(imgSrc)}" alt="" loading="lazy"
            onerror="this.onerror=null;this.src='assets/img/placeholder.svg'"
            class="w-full h-40 object-cover rounded-md border border-border-subtle bg-surface-muted">
        <header class="flex items-center justify-between gap-sm">
            <span data-component-id="chip-source-telegram" data-component-type="chip" data-component-variant="assist"
                class="inline-flex items-center gap-xs px-sm py-xs rounded-sm bg-warning-surface text-on-warning-surface border border-warning-border whitespace-nowrap">
                <span class="material-symbols-outlined text-label-sm" aria-hidden="true">warning</span>
                <span data-design-text-token="label-sm" class="font-label text-label-sm">${cleanText(item.source)}</span>
            </span>
            <time data-design-text-token="label-sm" class="font-label text-label-sm text-text-tertiary tabular-nums">${timeHM(item.publishedAt || item.published_at)}</time>
        </header>
        <p data-design-text-token="body-md" class="font-body text-body-md text-on-surface line-clamp-3 text-pretty">${cleanSummary(item.summary || item.description || item.title || '', 220)}</p>
        <footer class="flex items-center justify-between gap-sm pt-sm border-t border-border-subtle">
            ${cat ? `<span data-design-text-token="label-sm" class="font-label text-label-sm text-text-secondary bg-surface-muted px-sm py-xs rounded-sm">${cat}</span>` : '<span></span>'}
            <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer"
                class="inline-flex items-center gap-xs px-md py-xs rounded-full bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary transition-colors duration-state-change ease-state-change whitespace-nowrap">
                <span data-design-text-token="label-md" class="font-label text-label-md">${isTelegram ? 'فتح في تيليجرام ↗' : 'اقرأ المزيد ↗'}</span>
            </a>
        </footer>`;

    return article;
}
