/* filters.comp.js — شريط البحث وأزرار التصنيفات وفلتر المصادر */

import { debounce } from '../utils/debounce.util.js';

const ACTIVE = ['bg-primary', 'text-on-primary', 'border-primary'];
const IDLE = ['bg-surface-card', 'text-text-secondary', 'border-border-subtle', 'hover:bg-surface-muted'];

/** تفعيل شكلي لحبة تصنيف واحدة وإلغاء الباقي */
export function setActivePill(pills, activePill) {
    pills.forEach((p) => {
        const isSelected = p === activePill;
        p.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        p.classList.remove(...(isSelected ? IDLE : ACTIVE));
        p.classList.add(...(isSelected ? ACTIVE : IDLE));
    });
}

/** ربط حبوب التصنيفات — onSelect(id) عند كل نقرة */
export function bindCategoryPills(container, onSelect) {
    const pills = Array.from(container.querySelectorAll('.category-pill, .cached-pill, .subfilter-tab'));
    pills.forEach((pill) => {
        pill.addEventListener('click', () => {
            setActivePill(pills, pill);
            onSelect(pill.getAttribute('data-category') || pill.getAttribute('data-channel-type') || 'all');
        });
    });
    return pills;
}

/** ربط حقل البحث مع debounce — onQuery(text) */
export function bindSearch(input, onQuery, delay = 250) {
    const handler = debounce((e) => onQuery(e.target.value), delay);
    input.addEventListener('input', handler);
    return () => input.removeEventListener('input', handler);
}

/**
 * قائمة منسدلة لفلتر نوع المصدر
 * @param {Object} opts {btn, menu, labelEl, options:{value:label}, current, onSelect}
 */
export function initSourceDropdown({ btn, menu, labelEl, options, current = 'all', onSelect }) {
    const checks = new Map();

    // بناء عناصر القائمة
    menu.innerHTML = '';
    Object.entries(options).forEach(([value, label]) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.setAttribute('role', 'option');
        item.setAttribute('data-source-type', value);
        item.className = 'source-option w-full text-right px-md py-sm hover:bg-surface-muted flex items-center justify-between';
        item.innerHTML = `
            <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface">${label}</span>
            <span class="material-symbols-outlined text-label-md text-primary source-check ${value === current ? '' : 'hidden'}" aria-hidden="true">check</span>`;
        checks.set(value, item.querySelector('.source-check'));
        item.addEventListener('click', () => {
            onSelect(value, label);
            menu.classList.add('hidden');
            btn.setAttribute('aria-expanded', 'false');
        });
        menu.appendChild(item);
    });

    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const expanded = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', String(!expanded));
        menu.classList.toggle('hidden');
    });

    document.addEventListener('click', () => {
        menu.classList.add('hidden');
        btn.setAttribute('aria-expanded', 'false');
    });

    return {
        setValue(value, label) {
            if (labelEl) labelEl.textContent = label;
            checks.forEach((check, v) => check.classList.toggle('hidden', v !== value));
        },
    };
}
