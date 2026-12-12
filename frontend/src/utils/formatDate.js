/* Date + currency formatting.
   Currency is read from localStorage ('expense-tracker-currency', default INR)
   so the Profile/Settings currency choice applies app-wide.
   Dates are parsed as LOCAL dates (never UTC) so "today" defaults never
   shift by one day. Display style: "8 Dec 2026" (en-GB short). */

export const CURRENCY_KEY = 'expense-tracker-currency';
export const SUPPORTED_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'];

const CURRENCY_LOCALE = { INR: 'en-IN', USD: 'en-US', EUR: 'de-DE', GBP: 'en-GB' };
const CURRENCY_SYMBOL = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };

export function getCurrency() {
    try {
        const stored = localStorage.getItem(CURRENCY_KEY);
        if (stored && SUPPORTED_CURRENCIES.includes(stored)) return stored;
    } catch { /* storage unavailable */ }
    return 'INR';
}

export function setCurrency(code) {
    const value = SUPPORTED_CURRENCIES.includes(code) ? code : 'INR';
    try { localStorage.setItem(CURRENCY_KEY, value); } catch { /* ignore */ }
    window.dispatchEvent(new CustomEvent('expense-tracker-currency-change', { detail: value }));
    return value;
}

export function currencySymbol(code = getCurrency()) {
    return CURRENCY_SYMBOL[code] || code;
}

export function formatCurrency(amount) {
    const currency = getCurrency();
    const value = Number(amount ?? 0);
    try {
        return new Intl.NumberFormat(CURRENCY_LOCALE[currency] || 'en-IN', {
            style: 'currency',
            currency,
            maximumFractionDigits: value % 1 === 0 ? 0 : 2,
        }).format(value);
    } catch {
        return `${currencySymbol(currency)}${value.toLocaleString('en-IN')}`;
    }
}

/** Parse a 'YYYY-MM-DD' string as a local date (no UTC shift). */
export function parseLocalDate(dateString) {
    if (!dateString) return null;
    if (dateString instanceof Date) return dateString;
    const [y, m, d] = String(dateString).split('-').map(Number);
    if (!y || !m || !d) {
        const parsed = new Date(dateString);
        return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
    return new Date(y, m - 1, d);
}

/** Format a Date object as local 'YYYY-MM-DD'. */
export function toLocalISODate(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export function todayISO() {
    return toLocalISODate(new Date());
}

export function formatDate(dateString) {
    const date = parseLocalDate(dateString);
    if (!date) return '';
    return date.toLocaleDateString('en-GB', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

/** Short form: "8 Dec". */
export function formatDateShort(dateString) {
    const date = parseLocalDate(dateString);
    if (!date) return '';
    return date.toLocaleDateString('en-GB', { month: 'short', day: 'numeric' });
}

export function formatMonth(monthStr) {
    if (!monthStr) return '';
    const [year, month] = monthStr.split('-');
    const date = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
    return date.toLocaleDateString('en-GB', { year: 'numeric', month: 'long' });
}

export function getUniqueMonths(items) {
    const months = [...new Set((items || []).map((item) => String(item.date || '').substring(0, 7)).filter(Boolean))];
    return months.sort().reverse();
}

/** "Today", "Yesterday", or "8 Dec 2026" — for grouped transaction lists. */
export function groupLabel(dateString) {
    const today = todayISO();
    const yesterday = toLocalISODate(new Date(Date.now() - 86400000));
    if (dateString === today) return `Today · ${formatDateShort(dateString)}`;
    if (dateString === yesterday) return `Yesterday · ${formatDateShort(dateString)}`;
    return formatDate(dateString);
}
