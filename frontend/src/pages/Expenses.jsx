import { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Plus, X, Pencil, ReceiptText, SearchX } from 'lucide-react';
import { formatCurrency, formatDate, formatMonth, getUniqueMonths, todayISO, currencySymbol } from '../utils/formatDate';
import { getExpenseCategories, categoryMeta, categoryClass, PAYMENT_METHODS } from '../utils/categories';
import { useAuth } from '../context/auth';
import { useLocalTransactions } from '../offline/useLocalTransactions';
import { deleteTransaction, saveTransaction } from '../offline/transactionStore';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import './Expenses.css';

const SORT_OPTIONS = [
    { value: 'date_desc', label: 'Date (Newest)' },
    { value: 'date_asc', label: 'Date (Oldest)' },
    { value: 'amount_desc', label: 'Amount (High → Low)' },
    { value: 'amount_asc', label: 'Amount (Low → High)' }
];

const emptyForm = {
    description: '',
    amount: '',
    category: 'FOOD',
    paymentMethod: 'Bank account',
    date: todayISO()
};

function Expenses() {
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = useAuth();
    const { transactions: expenses, loading, reload: fetchExpenses } = useLocalTransactions(user.userId, 'expense');
    const [form, setForm] = useState(emptyForm);
    const [editingId, setEditingId] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [confirmDeleteId, setConfirmDeleteId] = useState(null);

    const [filterCategory, setFilterCategory] = useState('ALL');
    const [filterMonth, setFilterMonth] = useState('ALL');
    const [sortBy, setSortBy] = useState('date_desc');

    const categories = useMemo(() => getExpenseCategories(), []);
    const CATEGORIES = useMemo(() => ['ALL', ...categories.map((c) => c.key)], [categories]);

    const handleEdit = (expense) => {
        setForm({
            description: expense.description,
            amount: expense.amount.toString(),
            category: expense.category,
            paymentMethod: expense.paymentMethod || 'Bank account',
            date: expense.date
        });
        setEditingId(expense.clientId || expense.id);
        setShowForm(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    useEffect(() => {
        if (loading) return;
        const editId = location.state?.editTransactionId;
        if (editId === undefined || editId === null) return;
        const timer = window.setTimeout(() => {
            const expense = expenses.find((item) => String(item.id) === String(editId)
                || String(item.clientId) === String(editId));
            if (expense) handleEdit(expense);
            else setError('Could not find the expense to edit.');
            navigate(location.pathname, { replace: true, state: null });
        }, 0);
        return () => window.clearTimeout(timer);
    }, [loading, expenses, location.state, location.pathname, navigate]);

    const availableMonths = useMemo(() => getUniqueMonths(expenses), [expenses]);

    const filteredExpenses = useMemo(() => {
        let result = [...expenses];

        if (filterCategory !== 'ALL') {
            result = result.filter((e) => categoryMeta(e.category).key === filterCategory || e.category === filterCategory);
        }

        if (filterMonth !== 'ALL') {
            result = result.filter(e => e.date.startsWith(filterMonth));
        }

        switch (sortBy) {
            case 'date_desc':
                result.sort((a, b) => new Date(b.date) - new Date(a.date));
                break;
            case 'date_asc':
                result.sort((a, b) => new Date(a.date) - new Date(b.date));
                break;
            case 'amount_desc':
                result.sort((a, b) => b.amount - a.amount);
                break;
            case 'amount_asc':
                result.sort((a, b) => a.amount - b.amount);
                break;
            default:
                break;
        }

        return result;
    }, [expenses, filterCategory, filterMonth, sortBy]);

    const totalFiltered = useMemo(() => {
        return filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
    }, [filteredExpenses]);

    const hasActiveFilters = filterCategory !== 'ALL' || filterMonth !== 'ALL' || sortBy !== 'date_desc';

    const clearFilters = () => {
        setFilterCategory('ALL');
        setFilterMonth('ALL');
        setSortBy('date_desc');
    };

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submitting) return;
        if (!editingId) {
            setError('Use Add Transaction to create a new expense.');
            return;
        }
        setError('');
        setSubmitting(true);

        const payload = {
            ...form,
            amount: parseFloat(form.amount)
        };

        try {
            await saveTransaction(user.userId, 'expense', payload, editingId);
            await fetchExpenses();
            setForm(emptyForm);
            setEditingId(null);
            setShowForm(false);
        } catch (err) {
            setError(err.response?.data?.error || 'Something went wrong');
        } finally {
            setSubmitting(false);
        }
    };

    const requestDelete = (id) => {
        if (deletingId) return;
        setConfirmDeleteId(id);
    };

    const confirmDelete = async () => {
        const id = confirmDeleteId;
        if (!id || deletingId) return;
        setDeletingId(id);
        setConfirmDeleteId(null);
        try {
            await deleteTransaction(user.userId, 'expense', id);
            setError('');
            setForm(emptyForm);
            setEditingId(null);
            setShowForm(false);
            await fetchExpenses();
        } catch (error) {
            console.error('Failed to delete expense locally', error);
            setError('Failed to delete expense');
        } finally {
            setDeletingId(null);
        }
    };

    const handleCancel = () => {
        setForm(emptyForm);
        setEditingId(null);
        setShowForm(false);
        setError('');
    };

    if (loading) {
        return (
            <div className="expenses">
                <div className="page-header">
                    <div>
                        <h1 className="page-heading">Expenses</h1>
                        <p className="page-subheading">Track and manage your spending</p>
                    </div>
                </div>
                <div className="skeleton skeleton-table" />
            </div>
        );
    }

    const noResults = filteredExpenses.length === 0;

    return (
        <div className="expenses">
            <div className="page-header">
                <div>
                    <h1 className="page-heading">Expenses</h1>
                    <p className="page-subheading">Track and manage your spending</p>
                </div>
                {!showForm && (
                    <button className="btn-add" onClick={() => navigate('/add')}>
                        <span className="btn-add-icon"><Plus size={14} /></span>
                        <span className="btn-add-text">Add Expense</span>
                    </button>
                )}
            </div>

            {error && <div className="alert alert-error" role="alert">{error}</div>}

            {showForm && (
                <div className="form-card">
                    <div className="form-card-header">
                        <h2 className="form-card-title">
                            {editingId ? 'Edit Expense' : 'New Expense'}
                        </h2>
                        {editingId && (
                            <button
                                type="button"
                                className="btn btn-danger form-card-delete"
                                onClick={() => requestDelete(editingId)}
                                disabled={submitting || deletingId === editingId}
                            >
                                Delete
                            </button>
                        )}
                        <button className="form-card-close" onClick={handleCancel} aria-label="Close form">
                            <X size={18} />
                        </button>
                    </div>
                    <form onSubmit={handleSubmit} className="entry-form">
                        <div className="form-grid">
                            <div className="form-group">
                                <label htmlFor="exp-desc">Description</label>
                                <input
                                    id="exp-desc"
                                    type="text"
                                    name="description"
                                    value={form.description}
                                    onChange={handleChange}
                                    placeholder="e.g. Lunch at restaurant"
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label htmlFor="exp-amount">Amount ({currencySymbol()})</label>
                                <input
                                    id="exp-amount"
                                    type="number"
                                    name="amount"
                                    value={form.amount}
                                    onChange={handleChange}
                                    placeholder="0.00"
                                    min="0.01"
                                    step="0.01"
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label htmlFor="exp-cat">Category</label>
                                <select
                                    id="exp-cat"
                                    name="category"
                                    value={form.category}
                                    onChange={handleChange}
                                >
                                    {categories.map((c) => (
                                        <option key={c.key} value={c.key}>{c.label}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="form-group">
                                <label htmlFor="exp-method">Paid with</label>
                                <select
                                    id="exp-method"
                                    name="paymentMethod"
                                    value={form.paymentMethod}
                                    onChange={handleChange}
                                >
                                    {PAYMENT_METHODS.map((m) => (
                                        <option key={m} value={m}>{m}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="form-group">
                                <label htmlFor="exp-date">Date</label>
                                <input
                                    id="exp-date"
                                    type="date"
                                    name="date"
                                    value={form.date}
                                    onChange={handleChange}
                                    required
                                />
                            </div>
                        </div>
                        <div className="form-actions">
                            <button type="submit" className="btn btn-primary" disabled={submitting}>
                                {submitting ? 'Saving...' : 'Update Expense'}
                            </button>
                            <button type="button" className="btn btn-secondary" onClick={handleCancel} disabled={submitting}>
                                Cancel
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {expenses.length > 0 && (
                <div className="filter-bar">
                    <div className="filter-categories" role="group" aria-label="Filter by category">
                        {CATEGORIES.map(cat => (
                            <button
                                key={cat}
                                className={`filter-pill ${filterCategory === cat ? 'filter-pill-active' : ''}`}
                                onClick={() => setFilterCategory(cat)}
                            >
                                {cat === 'ALL' ? 'All' : categoryMeta(cat).label}
                            </button>
                        ))}
                    </div>

                    <div className="filter-controls">
                        <div className="filter-select-group">
                            <label htmlFor="filter-month">Month</label>
                            <select
                                id="filter-month"
                                value={filterMonth}
                                onChange={(e) => setFilterMonth(e.target.value)}
                            >
                                <option value="ALL">All Months</option>
                                {availableMonths.map(m => (
                                    <option key={m} value={m}>{formatMonth(m)}</option>
                                ))}
                            </select>
                        </div>

                        <div className="filter-select-group">
                            <label htmlFor="filter-sort">Sort By</label>
                            <select
                                id="filter-sort"
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value)}
                            >
                                {SORT_OPTIONS.map(opt => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                ))}
                            </select>
                        </div>

                        {hasActiveFilters && (
                            <button className="btn-clear-filters" onClick={clearFilters}>
                                <X size={14} /> Clear
                            </button>
                        )}
                    </div>
                </div>
            )}

            {noResults ? (
                <EmptyState
                    icon={expenses.length === 0 ? <ReceiptText size={28} /> : <SearchX size={28} />}
                    title={expenses.length === 0 ? 'No expenses yet' : 'No matching expenses'}
                    description={
                        expenses.length === 0
                            ? 'Start tracking by adding your first expense.'
                            : 'Try adjusting your filters to find what you are looking for.'
                    }
                    action={
                        expenses.length === 0 ? (
                        <button className="btn btn-primary" onClick={() => navigate('/add')}>
                                <Plus size={16} /> Add Expense
                            </button>
                        ) : (
                            <button className="btn-link" onClick={clearFilters}>
                                Clear filters
                            </button>
                        )
                    }
                />
            ) : (
                <>
                    <div className="results-bar">
                        <span className="results-count">
                            Showing {filteredExpenses.length} of {expenses.length} expenses
                        </span>
                        <span className="results-total">
                            Filtered total: {formatCurrency(totalFiltered)}
                        </span>
                    </div>

                    <div className="table-card">
                        <div className="table-responsive">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Date</th>
                                        <th>Description</th>
                                        <th>Category</th>
                                        <th>Paid with</th>
                                        <th className="text-right">Amount</th>
                                        <th className="text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredExpenses.map((exp) => (
                                        <tr key={exp.id}>
                                            <td className="td-date" data-label="Date">{formatDate(exp.date)}</td>
                                            <td className="td-desc" data-label="Description">{exp.description}</td>
                                            <td data-label="Category">
                                                <span className={`category-badge ${categoryClass(exp.category)}`}>
                                                    {categoryMeta(exp.category).label}
                                                </span>
                                            </td>
                                            <td className="td-date" data-label="Paid with">{exp.paymentMethod || '—'}</td>
                                            <td className="text-right amount-expense" data-label="Amount">
                                                {formatCurrency(exp.amount)}
                                            </td>
                                            <td className="td-actions text-center" data-label="Actions">
                                                <button
                                                    className="btn-icon-action btn-table-action btn-edit-icon"
                                                    onClick={() => handleEdit(exp)}
                                                    aria-label={`Edit ${exp.description}`}
                                                    title="Edit"
                                                >
                                                    <Pencil size={16} />
                                                    <span>Edit</span>
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}

            <ConfirmDialog
                open={confirmDeleteId !== null}
                title="Delete expense?"
                message="This expense will be permanently removed. This action cannot be undone."
                confirmLabel="Delete"
                busy={deletingId !== null}
                onConfirm={confirmDelete}
                onCancel={() => setConfirmDeleteId(null)}
            />
        </div>
    );
}

export default Expenses;
