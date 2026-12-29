/* Category definitions shared by every screen.
   Canonical backend value = `key` (FOOD, TRAVEL, ... / SALARY, ...).
   Display label = `label` (Food, Transport, ...). Custom categories are
   stored by user in localStorage as a cache and persisted by the backend. */

import {
    UtensilsCrossed, Car, ShoppingBag, Zap, HeartPulse, Clapperboard,
    GraduationCap, MoreHorizontal, Briefcase, Laptop, Store, Percent,
    Home, TrendingUp, RotateCcw, Gift, Tag, ShoppingCart, PawPrint,
    Plane, Dumbbell, Wallet, CreditCard, Banknote,
} from 'lucide-react';

export const ICON_NAMES = [
    'tag', 'cart', 'paw', 'plane', 'dumbbell', 'gift', 'book', 'home',
];

export const ICON_COMPONENTS = {
    food: UtensilsCrossed, car: Car, bag: ShoppingBag, zap: Zap,
    heart: HeartPulse, film: Clapperboard, book: GraduationCap,
    dots: MoreHorizontal, brief: Briefcase, laptop: Laptop, store: Store,
    percent: Percent, home: Home, chart: TrendingUp, refund: RotateCcw,
    gift: Gift, tag: Tag, cart: ShoppingCart, paw: PawPrint, plane: Plane,
    dumbbell: Dumbbell, wallet: Wallet, card: CreditCard, cash: Banknote,
};

import { createElement } from 'react';

export function CategoryIcon({ icon, size = 20, ...rest }) {
    const Icon = ICON_COMPONENTS[icon] || Tag;
    return createElement(Icon, { size, ...rest });
}

export const EXPENSE_CATEGORIES = [
    { key: 'FOOD', label: 'Food', color: '#e8930c', soft: '#fdf0dc', icon: 'food' },
    { key: 'TRAVEL', label: 'Transport', color: '#0284c7', soft: '#e0f2fe', icon: 'car' },
    { key: 'SHOPPING', label: 'Shopping', color: '#db2777', soft: '#fce7f3', icon: 'bag' },
    { key: 'BILLS', label: 'Bills', color: '#4f46e5', soft: '#eeecff', icon: 'zap' },
    { key: 'HEALTH', label: 'Health', color: '#149a52', soft: '#e4f6ec', icon: 'heart' },
    { key: 'ENTERTAINMENT', label: 'Entertainment', color: '#7c3aed', soft: '#ede9fe', icon: 'film' },
    { key: 'EDUCATION', label: 'Education', color: '#0d9488', soft: '#ccfbf1', icon: 'book' },
    { key: 'OTHER', label: 'Other', color: '#6d7290', soft: '#eceef6', icon: 'dots' },
];

export const INCOME_CATEGORIES = [
    { key: 'SALARY', label: 'Salary', color: '#149a52', soft: '#e4f6ec', icon: 'brief' },
    { key: 'FREELANCE', label: 'Freelance', color: '#0284c7', soft: '#e0f2fe', icon: 'laptop' },
    { key: 'BUSINESS', label: 'Business', color: '#e8930c', soft: '#fdf0dc', icon: 'store' },
    { key: 'INTEREST', label: 'Interest', color: '#0d9488', soft: '#ccfbf1', icon: 'percent' },
    { key: 'RENTAL', label: 'Rental', color: '#db2777', soft: '#fce7f3', icon: 'home' },
    { key: 'INVESTMENT', label: 'Investment', color: '#4f46e5', soft: '#eeecff', icon: 'chart' },
    { key: 'REFUND', label: 'Refund', color: '#7c3aed', soft: '#ede9fe', icon: 'refund' },
    { key: 'GIFT', label: 'Gift', color: '#e5484d', soft: '#fdecec', icon: 'gift' },
];

export const CUSTOM_COLORS = [
    { color: '#e8930c', soft: '#fdf0dc' },
    { color: '#db2777', soft: '#fce7f3' },
    { color: '#4f46e5', soft: '#eeecff' },
    { color: '#149a52', soft: '#e4f6ec' },
    { color: '#0284c7', soft: '#e0f2fe' },
    { color: '#7c3aed', soft: '#ede9fe' },
    { color: '#0d9488', soft: '#ccfbf1' },
    { color: '#e5484d', soft: '#fdecec' },
];

export const PAYMENT_METHODS = ['Bank account', 'Cash wallet', 'Credit card', 'UPI'];

const CUSTOM_KEY = 'expense-tracker-custom-categories';
const ACTIVE_USER_KEY = 'expense-tracker-active-category-user-id';

function readCategoryList(key) {
    try {
        const stored = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(stored) ? stored : [];
    } catch {
        return [];
    }
}

function getActiveStorageKey() {
    try {
        const userId = localStorage.getItem(ACTIVE_USER_KEY);
        return userId ? `${CUSTOM_KEY}:${userId}` : null;
    } catch {
        return null;
    }
}

function notifyCategoriesChanged() {
    window.dispatchEvent(new CustomEvent('expense-tracker-categories-change'));
}

export function setActiveCategoryUser(userId) {
    if (userId === undefined || userId === null || userId === '') {
        throw new Error('A user ID is required to load custom categories.');
    }
    localStorage.setItem(ACTIVE_USER_KEY, String(userId));
}

export function clearActiveCategoryUser() {
    try {
        localStorage.removeItem(ACTIVE_USER_KEY);
    } catch {
        // A logout should not fail if browser storage is unavailable.
    }
}

export function getLegacyCustomCategories() {
    return readCategoryList(CUSTOM_KEY);
}

export function clearLegacyCustomCategories() {
    localStorage.removeItem(CUSTOM_KEY);
}

export function replaceCustomCategoriesForUser(userId, categories) {
    if (userId === undefined || userId === null || userId === '') {
        throw new Error('A user ID is required to save custom categories.');
    }
    const list = Array.isArray(categories) ? categories : [];
    localStorage.setItem(`${CUSTOM_KEY}:${userId}`, JSON.stringify(list));
    if (localStorage.getItem(ACTIVE_USER_KEY) === String(userId)) {
        notifyCategoriesChanged();
    }
}

export function getCustomCategories(type) {
    const key = getActiveStorageKey();
    const list = key ? readCategoryList(key) : [];
    return type ? list.filter((c) => c.type === type) : list;
}

export function cacheCustomCategory(category) {
    const key = getActiveStorageKey();
    if (!key) throw new Error('Sign in before saving a custom category.');

    const list = getCustomCategories();
    const existingIndex = category.id
        ? list.findIndex((item) => String(item.id) === String(category.id))
        : list.findIndex((item) => item.name.toLowerCase() === category.name.toLowerCase());
    if (existingIndex < 0) {
        list.push(category);
    } else {
        list[existingIndex] = { ...list[existingIndex], ...category };
    }
    localStorage.setItem(key, JSON.stringify(list));
    notifyCategoriesChanged();
}

export function removeCachedCustomCategory(categoryId) {
    const key = getActiveStorageKey();
    if (!key) throw new Error('Sign in before removing a custom category.');
    const list = getCustomCategories().filter((item) => String(item.id) !== String(categoryId));
    localStorage.setItem(key, JSON.stringify(list));
    notifyCategoriesChanged();
}

function toCustomDef(c) {
    return {
        key: c.name, name: c.name, label: c.name, color: c.color, soft: c.soft,
        icon: c.icon || 'tag', custom: true, type: c.type, id: c.id, clientId: c.clientId,
    };
}

export function getExpenseCategories() {
    return [...EXPENSE_CATEGORIES, ...getCustomCategories('expense').map(toCustomDef)];
}

export function getIncomeCategories() {
    return [...INCOME_CATEGORIES, ...getCustomCategories('income').map(toCustomDef)];
}

/** Validate a custom category name before it is sent to the server. */
export function validateCustomCategory({ name, excludeId }) {
    const clean = String(name || '').trim().replace(/\s+/g, ' ');
    if (!clean) return { ok: false, error: 'Give the category a name.' };
    const all = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
    const exists = all.some((c) => c.key.toLowerCase() === clean.toLowerCase()
        || c.label.toLowerCase() === clean.toLowerCase())
        || getCustomCategories().some((c) => c.name.toLowerCase() === clean.toLowerCase()
            && String(c.id) !== String(excludeId));
    if (exists) return { ok: false, error: `"${clean}" already exists — pick it from the grid.` };
    return { ok: true, name: clean };
}

/** Resolve any stored category value (backend key, display label, or custom
    name) to its display metadata. Unknown values get a neutral tile. */
export function categoryMeta(value) {
    const v = String(value ?? '').trim();
    if (!v) return { key: 'OTHER', label: 'Other', color: '#6d7290', soft: '#eceef6', icon: 'dots' };
    const all = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
    const found = all.find((c) => c.key.toLowerCase() === v.toLowerCase()
        || c.label.toLowerCase() === v.toLowerCase());
    if (found) return found;
    const custom = getCustomCategories().find((c) => c.name.toLowerCase() === v.toLowerCase());
    if (custom) return toCustomDef(custom);
    return { key: v, label: v, color: '#6d7290', soft: '#eceef6', icon: 'dots', custom: true };
}

/** CSS-class suffix for the legacy category-badge styles. */
export function categoryClass(value) {
    const meta = categoryMeta(value);
    return `cat-${meta.key.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
}
