/* theme.js — التبديل بين الوضع النهاري والليلي
   يضبط data-theme على <html> ويخزّن التفضيل في localStorage.
   إذا لم يُحفَظ تفضيل، يتبع prefers-color-scheme عبر CSS. */
(function () {
    'use strict';

    var STORAGE_KEY = 'slna-theme';
    var root = document.documentElement;

    function savedTheme() {
        try {
            return localStorage.getItem(STORAGE_KEY);
        } catch (e) {
            return null;
        }
    }

    function systemTheme() {
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }

    function effectiveTheme() {
        return savedTheme() || systemTheme();
    }

    function applyTheme(theme) {
        root.setAttribute('data-theme', theme);
        try {
            localStorage.setItem(STORAGE_KEY, theme);
        } catch (e) { /* التخزين غير متاح */ }
        updateIcons(theme);
    }

    function updateIcons(theme) {
        var iconName = theme === 'dark' ? 'light_mode' : 'dark_mode';
        var icons = document.querySelectorAll('[data-theme-toggle-icon]');
        for (var i = 0; i < icons.length; i++) {
            icons[i].textContent = iconName;
        }
    }

    function init() {
        var buttons = document.querySelectorAll('[data-theme-toggle]');
        for (var i = 0; i < buttons.length; i++) {
            buttons[i].addEventListener('click', function () {
                applyTheme(effectiveTheme() === 'dark' ? 'light' : 'dark');
            });
        }
        updateIcons(effectiveTheme());

        // متابعة تغيّر تفضيل النظام عند عدم وجود اختيار يدوي
        var mq = window.matchMedia('(prefers-color-scheme: dark)');
        var onSystemChange = function () {
            if (!savedTheme()) {
                updateIcons(systemTheme());
            }
        };
        if (mq.addEventListener) {
            mq.addEventListener('change', onSystemChange);
        } else if (mq.addListener) {
            mq.addListener(onSystemChange);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
