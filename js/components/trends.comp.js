/* trends.comp.js — شريط/لوحة المواضيع الرائجة مع وسم مصدر كل ترند */

import { cleanText } from '../utils/sanitize.util.js';

/**
 * @param {Array} trends — [{rank, query, platform}]
 * @param {HTMLElement} container — الحاوية التي ستُبنى داخلها البطاقات
 */
export function renderTrends(trends, container) {
    if (!container) return;
    container.innerHTML = '';

    const frag = document.createDocumentFragment();
    trends.forEach((t, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('data-trend-query', t.query || '');
        btn.setAttribute('data-component-id', 'card-interactive');
        btn.setAttribute('data-component-type', 'card');
        btn.setAttribute('data-component-variant', 'interactive');
        btn.className = 'trend-card text-right bg-surface-card border border-border-subtle rounded-lg p-md flex flex-col justify-between gap-sm min-w-0 hover:border-primary';

        btn.innerHTML = `
            <div class="flex items-center justify-between gap-sm w-full">
                <span data-design-text-token="label-xs" class="font-label text-label-xs text-primary tabular-nums">#${i + 1}</span>
                <span data-design-text-token="label-xs" class="font-label text-label-xs text-text-secondary bg-surface-muted px-sm py-xs rounded-sm">${cleanText(t.platform || '')}</span>
            </div>
            <h3 data-design-text-token="title-sm" class="font-title text-title-sm text-on-surface line-clamp-2">${cleanText(t.query || '')}</h3>`;

        frag.appendChild(btn);
    });
    container.appendChild(frag);
}
