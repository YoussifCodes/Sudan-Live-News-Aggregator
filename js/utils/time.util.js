/* time.util.js — تحويل التوقيت إلى صيغة نسبية بالعربية */

function toArabicNumber(n) {
    // تحويل الأرقام إلى أرقام عربية مشرقية كما في التصميم
    const map = { '0': '٠', '1': '١', '2': '٢', '3': '٣', '4': '٤', '5': '٥', '6': '٦', '7': '٧', '8': '٨', '9': '٩' };
    return String(n).replace(/\d/g, (d) => map[d]);
}

const DUAL = { 'دقيقة': 'دقيقتين', 'ساعة': 'ساعتين', 'يوم': 'يومين' };

/**
 * تُرجع وقتاً نسبياً بالعربية مثل "منذ 5 دقائق"
 * @param {string|number|Date} date
 */
export function timeAgo(date) {
    const then = new Date(date).getTime();
    if (Number.isNaN(then)) return '';

    const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
    if (seconds < 60) return 'الآن';

    // [secondsLimit, divisor, suffix] — القيمة دائماً بالثواني الأصلية
    const steps = [
        [3600, 60, 'دقيقة'],
        [86400, 3600, 'ساعة'],
        [2592000, 86400, 'يوم'],
        [31536000, 2592000, 'شهر'],
        [Infinity, 31536000, 'سنة'],
    ];

    for (const [limit, div, suffix] of steps) {
        if (seconds < limit) {
            const value = Math.floor(seconds / div);
            const label = DUAL[suffix] && value === 2 ? DUAL[suffix]
                : `${toArabicNumber(value)} ${suffix}`;
            return `منذ ${label}`;
        }
    }
    return '';
}

/** صيغة وقت مطلقة مختصرة لبيانات "آخر تحديث" */
export function formatTimeHM(date) {
    const d = new Date(date);
    return d.toLocaleTimeString('ar-SD', { hour: 'numeric', minute: '2-digit' });
}
