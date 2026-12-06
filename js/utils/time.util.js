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

    let seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
    if (seconds < 60) return 'الآن';

    const steps = [
        { limit: 3600, div: 60, suffix: 'دقيقة' },
        { limit: 86400, div: 3600, suffix: 'ساعة' },
        { limit: 2592000, div: 86400, suffix: 'يوم' },
        { limit: 31536000, div: 2592000, suffix: 'شهر' },
        { limit: Infinity, div: 31536000, suffix: 'سنة' },
    ];

    for (const s of steps) {
        if (seconds < s.limit) {
            const value = Math.floor(seconds / s.div);
            const label = DUAL[s.suffix] && value === 2 ? DUAL[s.suffix]
                : `${toArabicNumber(value)} ${s.suffix}`;
            return `منذ ${label}`;
        }
        seconds = Math.floor(seconds / s.div);
    }
    return '';
}

/** صيغة وقت مطلقة مختصرة لبيانات "آخر تحديث" */
export function formatTimeHM(date) {
    const d = new Date(date);
    return d.toLocaleTimeString('ar-SD', { hour: 'numeric', minute: '2-digit' });
}
