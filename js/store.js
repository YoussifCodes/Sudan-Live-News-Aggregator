/* store.js — إدارة حالة الواجهة المشتركة بين الصفحات
   (البحث الحالي، التصنيف المختار، نوع المصدر، حالة الاتصال) */

export function createStore(initial = {}) {
    const state = { ...initial };
    const listeners = new Set();

    return {
        get() {
            return { ...state };
        },
        set(patch) {
            Object.assign(state, patch);
            listeners.forEach((fn) => fn({ ...state }));
        },
        subscribe(fn) {
            listeners.add(fn);
            return () => listeners.delete(fn);
        },
    };
}

/* حالة الاتصال العامة — تُحدَّث من أحداث المتصفح */
export function initConnectivity(store) {
    const update = () => store.set({ online: navigator.onLine });
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
}
