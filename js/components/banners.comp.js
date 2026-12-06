/* banners.comp.js — تنبيهات الأوفلاين، تنبيه محتوى تيليجرام، وحالة الخطأ/الفراغ */

/**
 * يُظهر شريط تنبيه علوي داخل الهيدر (أوفلاين / خطأ)
 * @param {HTMLElement} header — عنصر الهيدر
 * @param {Object} opts {type:'offline'|'error'|'telegram', text}
 * @returns {HTMLElement} عنصر الشريط
 */
export function showBanner(header, { type = 'offline', text } = {}) {
    hideBanner(header);

    const banner = document.createElement('div');
    banner.className = type === 'error'
        ? 'bg-warning-surface text-on-warning-surface border-b border-warning-border'
        : 'bg-offline-surface text-on-offline-surface border-b border-warning-border';
    banner.setAttribute('role', 'status');
    banner.dataset.banner = type;

    const icon = type === 'error' ? 'error' : type === 'telegram' ? 'campaign' : 'wifi_off';
    banner.innerHTML = `
        <div class="max-w-5xl mx-auto px-lg py-sm flex items-center gap-sm">
            <span class="material-symbols-outlined text-title-sm shrink-0" aria-hidden="true">${icon}</span>
            <p data-design-text-token="label-sm" class="font-label text-label-sm">${text || defaultText(type)}</p>
        </div>`;

    header.prepend(banner);
    return banner;
}

function defaultText(type) {
    switch (type) {
        case 'error': return 'تعذر تحديث الأخبار — يتم عرض آخر نسخة محفوظة';
        case 'telegram': return 'محتوى تيليجرام غير موثّق — تحقق من المصادر قبل التداول';
        default: return 'أنت غير متصل بالإنترنت — يتم عرض آخر نسخة محفوظة';
    }
}

/** إخفاء أي شريط تنبيه سابق داخل الهيدر */
export function hideBanner(header) {
    if (!header) return;
    const existing = header.querySelector('[data-banner]');
    if (existing) existing.remove();
}

/**
 * يستمع لتغيّر الاتصال ويُظهر/يخفي شريط الأوفلاين تلقائياً
 */
export function initConnectivityBanner(header) {
    if (!header) return;
    const update = () => {
        if (navigator.onLine) {
            const b = header.querySelector('[data-banner="offline"]');
            if (b) b.remove();
        } else {
            showBanner(header, { type: 'offline' });
        }
    };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
}
