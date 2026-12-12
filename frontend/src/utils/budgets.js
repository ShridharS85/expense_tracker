/* Monthly budgets — frontend-only (stored in localStorage).
   Defaults mirror the reference UI: ₹32,000 total. */

const BUDGET_KEY = 'expense-tracker-budgets';
export const DEFAULT_CUSTOM_CATEGORY_BUDGET = 15000;

export const DEFAULT_BUDGETS = {
    total: 32000,
    byCategory: { FOOD: 6000, TRAVEL: 4000, SHOPPING: 6000, BILLS: 14000 },
};

export function getBudgets() {
    try {
        const stored = JSON.parse(localStorage.getItem(BUDGET_KEY) || '{}');
        return {
            total: Number(stored.total) > 0 ? Number(stored.total) : DEFAULT_BUDGETS.total,
            byCategory: { ...DEFAULT_BUDGETS.byCategory, ...(stored.byCategory || {}) },
        };
    } catch {
        return { total: DEFAULT_BUDGETS.total, byCategory: { ...DEFAULT_BUDGETS.byCategory } };
    }
}

export function setBudgets(budgets) {
    try {
        localStorage.setItem(BUDGET_KEY, JSON.stringify(budgets));
        window.dispatchEvent(new CustomEvent('expense-tracker-budgets-change'));
    } catch { /* ignore */ }
    return budgets;
}

export function setBudgetTotal(total) {
    const budgets = getBudgets();
    budgets.total = Number(total) > 0 ? Number(total) : DEFAULT_BUDGETS.total;
    return setBudgets(budgets);
}

export function setCategoryBudget(category, amount) {
    const key = String(category ?? '').trim();
    const value = Number(amount);
    if (!key || !Number.isFinite(value) || value <= 0) {
        throw new Error('Category and a budget greater than zero are required.');
    }

    const budgets = getBudgets();
    budgets.byCategory = { ...budgets.byCategory, [key]: value };
    return setBudgets(budgets);
}
