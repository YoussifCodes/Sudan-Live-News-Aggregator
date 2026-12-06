/* header.comp.js — الهيدر ومؤشر التحديث الحي + سلوك إخفاء الهيدر عند التمرير */

import { timeAgo } from '../utils/time.util.js';

/** تحديث شارة "محدّث منذ ..." في الهيدر */
export function updateLiveBadge(el, date = new Date()) {
    if (!el) return;
    const inner = el.querySelector('[data-live-text]') || el;
    inner.textContent = `محدّث منذ ${timeAgo(date)} • تحديث تلقائي`;
}

/**
 * إخفاء/إظهار الهيدر عند التمرير (نمط تويتر):
 * يختفي عند النزول لأسفل بعد عتبة معينة، ويظهر عند الصعود.
 */
export function initScrollHide(header) {
    if (!header) return;
    let lastY = window.scrollY;
    let ticking = false;

    function onScroll() {
        const y = window.scrollY;
        const delta = y - lastY;
        if (Math.abs(delta) > 4) {
            if (y > 140 && delta > 0) {
                header.classList.add('-translate-y-full');
            } else if (delta < 0 || y <= 140) {
                header.classList.remove('-translate-y-full');
            }
            lastY = y;
        }
        ticking = false;
    }

    window.addEventListener('scroll', () => {
        if (!ticking) {
            window.requestAnimationFrame(onScroll);
            ticking = true;
        }
    }, { passive: true });
}
