/* config.js — إعدادات المنصة وثوابت التصنيفات والمصادر */

// رابط الـ API الأساسي — نفس الأصل افتراضياً، يمكن تغييره لنطاق منفصل
export const API_BASE = '';

export const ENDPOINTS = {
    news: '/api/news',
    trends: '/api/trends',
    sources: '/api/sources',
};

// زمن التحديث التلقائي: 5–10 دقائق (المعدّل الافتراضي 7 دقائق)
export const REFRESH_INTERVAL_MS = 7 * 60 * 1000;

// مفاتيح التخزين المحلي
export const CACHE_KEYS = {
    news: 'slna-news-cache',
    trends: 'slna-trends-cache',
    lastUpdated: 'slna-last-updated',
};

// تصنيفات الأخبار
export const CATEGORIES = [
    { id: 'all', label: 'الكل' },
    { id: 'politics', label: 'سياسي' },
    { id: 'humanitarian', label: 'إنساني' },
    { id: 'economy', label: 'اقتصادي' },
    { id: 'sports', label: 'رياضي' },
    { id: 'tech', label: 'تقني' },
];

// أنواع المصادر لفلتر "المصدر"
export const SOURCE_TYPES = {
    all: 'كل المصادر',
    verified: 'المواقع الإخبارية الموثوقة',
    telegram: 'قنوات تيليغرام العامة',
};

// أنواع قنوات تيليجرام في صفحة المصدر
export const CHANNEL_TYPES = {
    all: 'الكل',
    news: 'قنوات إخبارية',
    field: 'رصد ميداني',
};

// منصات التواصل الداعمة كمصادر
export const SOCIAL_PLATFORMS = {
    telegram: { label: 'تيليجرام', sourceType: 'telegram' },
    youtube: { label: 'يوتيوب', sourceType: 'verified' },
    twitter: { label: 'تويتر / X', sourceType: 'verified' },
    facebook: { label: 'فيسبوك', sourceType: 'verified' },
};
