/* ad-slot.comp.js — نظام مواضع إعلانية معياري وغير مزعج
   - كل slot يحجز min-height ضد CLS، ويُخفى تماماً (display:none) إن لم يوجد إعلان
   - الإعلانات تُحمَّل lazy عبر IntersectionObserver وعند الاتصال فقط
   - لا يُعرض أي شيء عند فشل الشبكة/الحظر — صمت تام بدل صناديق خطأ */

import { AD_CONFIG } from '../config.js';

/** فحص جاهزية عرض الإعلانات: مفعّلة + أونلاين */
export function adsAllowed() {
    return AD_CONFIG.enabled === true && navigator.onLine !== false;
}

/** إنشاء عنصر إعلان بحاوية محجوزة + تسمية "إعلان" واضحة */
export function createAdSlot(zone) {
    const slot = document.createElement('aside');
    slot.className = 'ad-slot ad-slot--' + zone;
    slot.dataset.adZone = zone;
    slot.setAttribute('aria-label', 'مساحة إعلانية');
    const h = AD_CONFIG.minHeight[zone] || 90;
    slot.style.minHeight = h + 'px';
    slot.innerHTML = `
        <div class="ad-slot__inner">
            <span class="ad-slot__label font-label text-label-xs text-text-tertiary">إعلان</span>
            <div class="ad-slot__creative"></div>
        </div>`;
    return slot;
}

/** إخفاء/إظهار slot — عند الإخفاء ينهار ارتفاعه بالكامل (لا فراغات) */
function collapse(slot) {
    slot.hidden = true;
    slot.style.minHeight = '0';
    slot.style.display = 'none';
}
function reveal(slot) {
    slot.hidden = false;
    slot.style.display = '';
    slot.style.minHeight = (AD_CONFIG.minHeight[slot.dataset.adZone] || 90) + 'px';
}

/** تحميل المحتوى الإعلاني — lazy عند الاقتراب من viewport فقط */
function loadCreative(slot) {
    const creative = slot.querySelector('.ad-slot__creative');
    if (!creative || creative.dataset.loaded) return;
    creative.dataset.loaded = '1';

    // TODO: اربط هنا مزوّد الإعلانات الفعلي (AdSense/custom network).
    // حالياً provider='none' → لا يُعرض شيء (السلوك المطلوب عند الحظر/الفشل).
    const provider = AD_CONFIG.provider;
    if (provider === 'none' || !adsAllowed()) { collapse(slot); return; }

    // مثال مخصص: creative.innerHTML = '<a ...>...</a>' أو iframe
    fetch('data/ads.json', { signal: AbortSignal.timeout(5000) })
        .then((r) => (r.ok ? r.json() : null))
        .then((ads) => {
            const ad = Array.isArray(ads) ? ads.find((a) => a.zone === slot.dataset.adZone) : null;
            if (!ad || !ad.html) { collapse(slot); return; }
            creative.innerHTML = ad.html;
            reveal(slot);
        })
        .catch(() => collapse(slot)); // فشل = صمت
}

/** مراقبة الـ viewport — لا تحميل قبل الاقتراب */
const observer = ('IntersectionObserver' in window)
    ? new IntersectionObserver((entries) => {
        entries.forEach((e) => {
            if (e.isIntersecting) {
                loadCreative(e.target);
                observer.unobserve(e.target);
            }
        });
    }, { rootMargin: '200px' })
    : null;

/** تسجيل slot للتحميل الكسول — يُخفى فوراً حتى يقترب */
export function mountAdSlot(zone, parent, beforeEl = null) {
    if (!AD_CONFIG.zones[zone] || !adsAllowed()) return null;
    const slot = createAdSlot(zone);
    collapse(slot); // يبقى مخفياً حتى ينجح تحميل الإعلان
    if (beforeEl) parent.insertBefore(slot, beforeEl);
    else parent.appendChild(slot);
    if (observer) observer.observe(slot);
    else loadCreative(slot);
    return slot;
}

/** زراعة إعلان داخل الفيد بعد كل N بطاقة */
export function mountInFeedAds(feedList) {
    if (!AD_CONFIG.zones.inFeed || !adsAllowed()) return;
    const cards = feedList.querySelectorAll('.news-card, .telegram-post');
    const n = AD_CONFIG.inFeedEvery;
    for (let i = n; i < cards.length; i += n + 1) {
        mountAdSlot('inFeed', feedList, cards[i].nextSibling);
    }
}

/** تهيئة المناطق الثابتة (trends/footer) — عناصر [data-ad-zone] في HTML */
export function initAdZones() {
    if (!adsAllowed()) return;
    document.querySelectorAll('[data-ad-zone]').forEach((host) => {
        if (host.dataset.adFilled) return;
        host.dataset.adFilled = '1';
        mountAdSlot(host.dataset.adZone, host);
    });
    // إخفاء فوري عند انقطاع الاتصال
    window.addEventListener('offline', () => {
        document.querySelectorAll('.ad-slot').forEach(collapse);
    });
}
