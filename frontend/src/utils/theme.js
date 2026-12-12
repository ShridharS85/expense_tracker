/* Theme helpers — single source of truth for light/dark/system.
   Stored preference: 'expense-tracker-theme' = 'light' | 'dark' | 'system'.
   Legacy stored values 'light'/'dark' keep working. The resolved theme
   (what is actually applied) follows the OS while the preference is
   'system', live, via matchMedia. */

const STORAGE_KEY = 'expense-tracker-theme';
const EVENT_NAME = 'expense-tracker-theme-change';

export const THEME_CHOICES = ['light', 'dark', 'system'];

const mediaQuery = () =>
    typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

export function getThemePreference() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
    } catch { /* storage unavailable */ }
    return 'system';
}

/** @deprecated use getThemePreference() — kept for callers that stored light/dark. */
export function getStoredTheme() {
    return getThemePreference();
}

export function resolveTheme(preference = getThemePreference()) {
    if (preference === 'dark') return 'dark';
    if (preference === 'light') return 'light';
    return mediaQuery()?.matches ? 'dark' : 'light';
}

/** Resolved theme currently applied ('light' | 'dark'). */
export function getTheme() {
    return resolveTheme();
}

export function applyTheme(preference = getThemePreference()) {
    const resolved = resolveTheme(preference);
    document.documentElement.dataset.theme = resolved;
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: { preference, resolved } }));
    return resolved;
}

export function setTheme(theme) {
    const preference = theme === 'dark' || theme === 'light' || theme === 'system' ? theme : 'system';
    try {
        localStorage.setItem(STORAGE_KEY, preference);
    } catch { /* storage unavailable */ }
    return applyTheme(preference);
}

/** Subscribe to live OS changes while the preference is 'system'. */
export function watchSystemTheme() {
    const mq = mediaQuery();
    if (!mq || !mq.addEventListener) return () => {};
    const onChange = () => {
        if (getThemePreference() === 'system') applyTheme('system');
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
}

export function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/* React hook that re-renders when the resolved theme changes (for charts etc.) */
import { useSyncExternalStore } from 'react';

function subscribe(callback) {
    window.addEventListener(EVENT_NAME, callback);
    return () => window.removeEventListener(EVENT_NAME, callback);
}

function getSnapshot() {
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export function useTheme() {
    return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** React hook returning the stored preference ('light' | 'dark' | 'system'). */
export function useThemePreference() {
    return useSyncExternalStore(subscribe, () => getThemePreference(), () => getThemePreference());
}
