/* source.page.js — منطق source.html
   عرض أخبار مصدر واحد (قنوات تيليجرام) مع فلترة نوع القناة وتنبيه الموثوقية */

import { fetchNews } from '../api.js';
import { renderTelegramPost, googleNewsUrl, categoryImageUrl } from '../components/news-card.comp.js';
import { initScrollHide } from '../components/header.comp.js';
import { initConnectivityBanner } from '../components/banners.comp.js';

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
function toArabicNum(n) {
    return String(n).replace(/\d/g, (d) => ARABIC_DIGITS[d]);
}

function init() {
    const header = document.querySelector('header.sticky') || document.querySelector('header');
    const tabsWrap = document.getElementById('subfilter-tabs');
    const countEl = document.getElementById('channel-post-count');
    const feedSection = document.querySelector('section[aria-label="الخط الزمني لمنشورات تيليجرام"]');

    if (!tabsWrap || !feedSection) return;

    initScrollHide(header);
    initConnectivityBanner(header);

    let activeType = 'all';

    function applyFilters() {
        let visible = 0;
        feedSection.querySelectorAll('.telegram-post').forEach((post) => {
            const type = post.getAttribute('data-channel-type');
            const show = activeType === 'all' || type === activeType;
            post.classList.toggle('hidden', !show);
            if (show) visible++;
        });
        if (countEl) countEl.textContent = `${toArabicNum(visible)} منشورات`;
    }

    // تبويبات نوع القناة (aria-selected + تنسيق الحبة النشطة)
    const tabs = Array.from(tabsWrap.querySelectorAll('.subfilter-tab'));
    tabs.forEach((tab) => {
        tab.addEventListener('click', () => {
            activeType = tab.getAttribute('data-channel-type') || 'all';
            tabs.forEach((t) => {
                const active = t === tab;
                t.setAttribute('aria-selected', String(active));
                t.classList.toggle('bg-primary', active);
                t.classList.toggle('text-on-primary', active);
                t.classList.toggle('border-primary', active);
                t.classList.toggle('bg-surface-card', !active);
                t.classList.toggle('text-text-secondary', !active);
                t.classList.toggle('border-border-subtle', !active);
                t.classList.toggle('hover:bg-surface-muted', !active);
            });
            applyFilters();
        });
    });

    applyFilters();

    // إسناد صورة التصنيف للمنشورات الثابتة
    feedSection.querySelectorAll('.telegram-post').forEach((post) => {
        const img = post.querySelector('img');
        if (img) img.setAttribute('src', categoryImageUrl(post.getAttribute('data-category')));
    });

    // إصلاح روابط "فتح في تيليجرام" الرمزية (#tg-post-N) في المنشورات الثابتة
    feedSection.querySelectorAll('.telegram-post a[href^="#"]').forEach((a) => {
        const text = a.closest('.telegram-post')?.querySelector('p')?.textContent?.trim() || '';
        a.setAttribute('href', googleNewsUrl(text));
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
        const label = a.querySelector('span');
        if (label) label.textContent = 'اقرأ المزيد ↗';
    });

    // جلب أخبار تيليجرام من الـ API — عند النجاح يُعاد رسم القائمة
    fetchNews().then(({ data, source }) => {
        if (source === 'mock' || !Array.isArray(data) || !data.length) return;
        const telegramPosts = data.filter((n) => n.sourceType === 'telegram');
        if (!telegramPosts.length) return;

        feedSection.querySelectorAll('.telegram-post').forEach((p) => p.remove());
        const frag = document.createDocumentFragment();
        telegramPosts.forEach((item) => frag.appendChild(renderTelegramPost(item)));
        feedSection.appendChild(frag);
        applyFilters();
    }).catch(() => { /* نبقى على المحتوى الثابت */ });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
