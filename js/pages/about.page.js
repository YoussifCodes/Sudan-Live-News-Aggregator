/* about.page.js — منطق about.html
   تحديث حالة الاتصال والمصادر المتاحة */

import { fetchSources } from '../api.js';
import { initConnectivityBanner } from '../components/banners.comp.js';

const STATUS_TEXT = {
    online: 'متصل',
    offline: 'غير متصل',
};

function init() {
    const statusEl = document.getElementById('connection-status');
    const sourcesCountEl = document.getElementById('sources-count');

    const header = document.getElementById('site-header');
    if (header) initConnectivityBanner(header);

    function updateStatus() {
        if (!statusEl) return;
        const online = navigator.onLine;
        statusEl.textContent = STATUS_TEXT[online ? 'online' : 'offline'];
        statusEl.classList.toggle('text-live-indicator', online);
        statusEl.classList.toggle('text-on-warning-surface', !online);
        statusEl.classList.toggle('bg-live-surface', online);
        statusEl.classList.toggle('bg-warning-surface', !online);
    }

    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);
    updateStatus();

    // عدد المصادر المتاحة من الـ API (إن وُجد)
    fetchSources().then(({ data }) => {
        if (sourcesCountEl && Array.isArray(data) && data.length) {
            sourcesCountEl.textContent = ` — ${data.length} مصادر نشطة حالياً`;
        }
    }).catch(() => { });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
