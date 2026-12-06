/* debounce.util.js — تأخير تنفيذ الدالة لتخفيف الطلبات أثناء الكتابة */

/**
 * @param {Function} fn
 * @param {number} delay ميلي ثانية
 * @returns {Function} نسخة مؤجلة — استدعاؤها المتكرر يعيد المؤقت فقط
 */
export function debounce(fn, delay = 300) {
    let timer = null;
    return function (...args) {
        clearTimeout(timer);
        timer = setTimeout(() => fn.apply(this, args), delay);
    };
}

/** نسخة Promise — مفيدة عند استخدام النتيجة لاحقاً */
export function debounceAsync(fn, delay = 300) {
    let timer = null;
    return function (...args) {
        clearTimeout(timer);
        return new Promise((resolve) => {
            timer = setTimeout(() => resolve(fn.apply(this, args)), delay);
        });
    };
}
