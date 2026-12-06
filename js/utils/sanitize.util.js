/* sanitize.util.js — تنظيف النصوص القادمة من RSS وتيليجرام لمنع XSS وضبط طول الملخص */

const HTML_ENTITIES = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
};

/** تهريب النص قبل إدراجه في HTML */
export function escapeHtml(str) {
    if (str == null) return '';
    return String(str).replace(/[&<>"']/g, (ch) => HTML_ENTITIES[ch]);
}

/** إزالة وسوم HTML العشوئية من نصوص RSS */
export function stripHtml(str) {
    if (str == null) return '';
    return String(str)
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * تنظيف الملخص: إزالة الوسوم + تهريب + قص لطول أقصى مع علامة حذف
 * @param {string} text
 * @param {number} maxLength
 */
export function cleanSummary(text, maxLength = 160) {
    const clean = stripHtml(text);
    if (clean.length <= maxLength) return escapeHtml(clean);
    return escapeHtml(clean.slice(0, maxLength).replace(/\s+\S*$/, '')) + '…';
}

/** تهريب نص عادي للعرض داخل سمات/عناوين */
export function cleanText(str) {
    return escapeHtml(stripHtml(str));
}
