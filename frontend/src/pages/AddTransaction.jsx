import { useRef, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Plus, Pencil, Trash2 } from 'lucide-react';
import { formatCurrency, todayISO } from '../utils/formatDate';
import { useAuth } from '../context/AuthContext';
import {
    getExpenseCategories, getIncomeCategories, validateCustomCategory, cacheCustomCategory,
    removeCachedCustomCategory, CategoryIcon, CUSTOM_COLORS, ICON_NAMES, PAYMENT_METHODS,
} from '../utils/categories';
import { TransactionRow } from '../components/TransactionList';
import api from '../api/api';
import './AddTransaction.css';

const QUICK_ADD = [
    { title: 'Coffee', amount: 240, category: 'FOOD' },
    { title: 'Metro card', amount: 300, category: 'TRAVEL' },
    { title: 'Groceries', amount: 1240, category: 'FOOD' },
    { title: 'Fuel', amount: 2000, category: 'TRAVEL' },
];

function AddTransaction() {
    const navigate = useNavigate();
    const { categorySyncError } = useAuth();
    const [type, setType] = useState('expense');
    const [amount, setAmount] = useState('');
    const [category, setCategory] = useState('FOOD');
    const [title, setTitle] = useState('');
    const [date, setDate] = useState(todayISO());
    const [method, setMethod] = useState('Bank account');
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const saveInProgress = useRef(false);
    const [customTick, setCustomTick] = useState(0);

    const [createOpen, setCreateOpen] = useState(false);
    const [newName, setNewName] = useState('');
    const [newColorIdx, setNewColorIdx] = useState(2);
    const [newIcon, setNewIcon] = useState('tag');
    const [createError, setCreateError] = useState('');
    const [creatingCategory, setCreatingCategory] = useState(false);
    const [editingCategory, setEditingCategory] = useState(null);

    const categories = useMemo(
        () => (type === 'income' ? getIncomeCategories() : getExpenseCategories()),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [type, customTick]);

    const setTypeAndCategory = (t) => {
        setType(t);
        const list = t === 'income' ? getIncomeCategories() : getExpenseCategories();
        if (!list.some((c) => c.key === category)) setCategory(list[0].key);
        setCreateOpen(false);
        setError('');
    };

    const amountNum = parseFloat(String(amount).replace(/,/g, '')) || 0;

    const previewTxn = {
        id: 'preview', description: title.trim() || 'New transaction',
        category, paymentMethod: method, date,
        amount: type === 'income' ? amountNum : -amountNum, type,
    };

    const handleQuickAdd = (q) => {
        if (type !== 'expense') { setType('expense'); }
        setTitle(q.title);
        setAmount(String(q.amount));
        setCategory(q.category);
        setError('');
    };

    const handleCreateCategory = async () => {
        if (creatingCategory) return;
        const color = CUSTOM_COLORS[newColorIdx];
        const categoryData = {
            name: newName,
            type,
            color: color.color,
            soft: color.soft,
            icon: newIcon,
        };
        if (editingCategory) {
            setCreatingCategory(true);
            setCreateError('');
            const cleanName = newName.trim().replace(/\s+/g, ' ');
            if (!cleanName) {
                setCreatingCategory(false);
                setCreateError('Give the category a name.');
                return;
            }
            try {
                const response = await api.put(`/api/custom-categories/${editingCategory.id}`, {
                    ...categoryData,
                    name: cleanName,
                });
                cacheCustomCategory(response.data);
                setCategory(response.data.name);
                setEditingCategory(null);
                setNewName('');
                setCreateOpen(false);
                setCustomTick((v) => v + 1);
            } catch (err) {
                setCreateError(err.response?.data?.error || err.response?.data?.message || 'Could not update this category.');
            } finally {
                setCreatingCategory(false);
            }
            return;
        }
        const validation = validateCustomCategory(categoryData);
        if (!validation.ok) {
            setCreateError(validation.error);
            return;
        }

        setCreatingCategory(true);
        setCreateError('');
        try {
            const response = await api.post('/api/custom-categories', {
                ...categoryData,
                name: validation.name,
            });
            cacheCustomCategory(response.data);
            setNewName('');
            setCreateOpen(false);
            setCategory(response.data.name);
            setCustomTick((v) => v + 1);
        } catch (err) {
            setCreateError(
                err.response?.data?.error
                || err.response?.data?.message
                || 'Could not save this category. Please try again.'
            );
        } finally {
            setCreatingCategory(false);
        }
    };

    const startEditingCategory = (categoryDefinition) => {
        setEditingCategory(categoryDefinition);
        setNewName(categoryDefinition.name);
        const colorIndex = CUSTOM_COLORS.findIndex((c) => c.color === categoryDefinition.color);
        setNewColorIdx(colorIndex >= 0 ? colorIndex : 0);
        setNewIcon(categoryDefinition.icon || 'tag');
        setCreateError('');
        setCreateOpen(true);
    };

    const handleDeleteCategory = async (categoryDefinition) => {
        if (creatingCategory) return;
        if (!window.confirm(`Delete the "${categoryDefinition.name}" category?`)) return;
        setCreatingCategory(true);
        setCreateError('');
        try {
            await api.delete(`/api/custom-categories/${categoryDefinition.id}`);
            removeCachedCustomCategory(categoryDefinition.id);
            if (category === categoryDefinition.name) {
                setCategory(type === 'income' ? 'SALARY' : 'FOOD');
            }
            setEditingCategory(null);
            setCreateOpen(false);
            setCustomTick((v) => v + 1);
        } catch (err) {
            setCreateError(err.response?.data?.error || err.response?.data?.message || 'Could not delete this category.');
        } finally {
            setCreatingCategory(false);
        }
    };

    const handleSave = async () => {
        if (saveInProgress.current) return;

        const amt = parseFloat(String(amount).replace(/,/g, ''));
        if (!amt || amt <= 0) { setError('Enter an amount greater than ₹0.'); return; }
        if (!title.trim()) { setError('Give the transaction a title.'); return; }
        if (!date) { setError('Pick a date.'); return; }
        setError('');
        saveInProgress.current = true;
        setSaving(true);
        const payload = {
            description: title.trim(),
            amount: amt,
            category,
            date,
            paymentMethod: method,
        };
        try {
            const response = await api.post(type === 'income' ? '/api/income' : '/api/expenses', payload);
            const savedCategory = response.data?.category || category;
            navigate('/dashboard', { state: { saved: `${type === 'income' ? 'Income' : 'Expense'} added: ${title.trim()} · ${savedCategory} · ${formatCurrency(amt)}` } });
        } catch (err) {
            setError(err.response?.data?.error || err.response?.data?.message || 'Could not save the transaction. Please try again.');
        } finally {
            saveInProgress.current = false;
            setSaving(false);
        }
    };

    return (
        <div className="add-page">
            <div className="page-header">
                <div>
                    <h1 className="page-heading">Add transaction</h1>
                    <p className="page-subheading">Record income or an expense in seconds</p>
                </div>
            </div>

            <div className="add-grid">
                <div className="surface-card">
                    <div className="seg2 type" role="group" aria-label="Transaction type">
                        <button data-type="expense" className="exp" aria-pressed={type === 'expense'} onClick={() => setTypeAndCategory('expense')}>Expense</button>
                        <button data-type="income" className="inc" aria-pressed={type === 'income'} onClick={() => setTypeAndCategory('income')}>Income</button>
                    </div>

                    <div className="amount-box">
                        <div className="k">Amount</div>
                        <div className="amount-in">
                            <span className="rs">₹</span>
                            <input
                                type="text" inputMode="decimal" placeholder="0" aria-label="Amount in rupees"
                                value={amount}
                                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
                            />
                        </div>
                    </div>

                    <div className="field">
                        <label id="catLabel">{type === 'income' ? 'Income category' : 'Expense category'}</label>
                        {categorySyncError && <div className="filter-err" role="alert">{categorySyncError}</div>}
                        <div className="cat-grid">
                            {categories.map((c) => (
                                c.custom ? (
                                    <div className="custom-cat-option" key={c.key}>
                                        <button className="custom-cat-select" data-cat={c.key} aria-pressed={category === c.key} onClick={() => setCategory(c.key)}>
                                            <span className="tic" style={{ background: c.soft, color: c.color }}>
                                                <CategoryIcon icon={c.icon} size={20} />
                                            </span>
                                            <span className="cat-name">{c.label}</span>
                                        </button>
                                        <button type="button" className="category-action" aria-label={`Edit ${c.label}`} title={`Edit ${c.label}`} onClick={() => startEditingCategory(c)}>
                                            <Pencil size={13} />
                                        </button>
                                        <button type="button" className="category-action delete" aria-label={`Delete ${c.label}`} title={`Delete ${c.label}`} onClick={() => handleDeleteCategory(c)}>
                                            <Trash2 size={13} />
                                        </button>
                                    </div>
                                ) : (
                                    <button key={c.key} data-cat={c.key} aria-pressed={category === c.key} onClick={() => setCategory(c.key)}>
                                        <span className="tic" style={{ background: c.soft, color: c.color }}>
                                            <CategoryIcon icon={c.icon} size={20} />
                                        </span>
                                        <span className="cat-name">{c.label === 'Entertainment' ? 'Fun' : c.label}</span>
                                    </button>
                                )
                            ))}
                            <button className="new-cat" aria-expanded={createOpen} onClick={() => { setEditingCategory(null); setNewName(''); setCreateOpen((v) => !v); }}>
                                <span className="tic"><Plus size={20} /></span>
                                <span className="cat-name">New</span>
                            </button>
                        </div>

                        {createOpen && (
                            <div className="create-panel">
                                <h4>{editingCategory ? 'Edit category' : type === 'income' ? 'Create income category' : 'Create expense category'}</h4>
                                <p>{editingCategory ? 'Update the name, colour and icon.' : 'It will be added to the grid above and selected for this transaction.'}</p>
                                <input
                                    type="text" maxLength={24}
                                    placeholder={type === 'income' ? 'Category name, e.g. Bonus' : 'Category name, e.g. Pets'}
                                    aria-label="New category name"
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleCreateCategory(); } }}
                                />
                                <div className="pick-lab">Colour</div>
                                <div className="swatches" role="group" aria-label="Category colour">
                                    {CUSTOM_COLORS.map((c, i) => (
                                        <button key={c.color} aria-pressed={newColorIdx === i} style={{ background: c.color }} aria-label={`Category colour ${i + 1}`} onClick={() => setNewColorIdx(i)} />
                                    ))}
                                </div>
                                <div className="pick-lab">Icon</div>
                                <div className="icon-picks" role="group" aria-label="Category icon">
                                    {ICON_NAMES.map((ic) => (
                                        <button key={ic} aria-pressed={newIcon === ic} aria-label="Category icon" onClick={() => setNewIcon(ic)}>
                                            <CategoryIcon icon={ic} size={20} />
                                        </button>
                                    ))}
                                </div>
                                <div className="filter-err" role="alert">{createError}</div>
                                <div className="create-actions">
                                    <button className="ghost" disabled={creatingCategory} onClick={() => { setCreateOpen(false); setEditingCategory(null); setNewName(''); setCreateError(''); }}>Cancel</button>
                                    <button className="primary" disabled={creatingCategory} onClick={handleCreateCategory}>
                                        {creatingCategory ? 'Saving…' : editingCategory ? 'Update category' : 'Create category'}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="field">
                        <label htmlFor="fTitle">Title</label>
                        <input id="fTitle" type="text" placeholder="e.g. Weekly groceries" value={title} onChange={(e) => setTitle(e.target.value)} />
                    </div>

                    <div className="add-date-row">
                        <div className="field">
                            <label htmlFor="fDate">Date</label>
                            <input id="fDate" type="date" aria-label="Transaction date" value={date} onChange={(e) => setDate(e.target.value)} />
                        </div>
                        <div className="field">
                            <label htmlFor="fMethod">Paid with</label>
                            <select id="fMethod" value={method} onChange={(e) => setMethod(e.target.value)}>
                                {PAYMENT_METHODS.map((m) => (
                                    <option key={m} value={m}>{m === 'Bank account' ? 'Bank' : m === 'Cash wallet' ? 'Cash' : m === 'Credit card' ? 'Card' : m}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="form-err" role="alert">{error}</div>
                    <button className="save-btn" onClick={handleSave} disabled={saving}>
                        <Check size={18} /> {saving ? 'Saving…' : 'Save transaction'}
                    </button>
                </div>

                <div className="add-side">
                    <div className="surface-card">
                        <div className="card-head"><div><h3>Preview</h3><div className="sub">How it will appear in your list</div></div></div>
                        <TransactionRow txn={previewTxn} showDate />
                    </div>
                    <div className="surface-card">
                        <div className="card-head"><div><h3>Quick add</h3><div className="sub">Your frequent expenses</div></div></div>
                        <div className="filters" style={{ margin: 0 }}>
                            {QUICK_ADD.map((q) => (
                                <button key={q.title} onClick={() => handleQuickAdd(q)}>
                                    {q.title} · {formatCurrency(q.amount)}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default AddTransaction;
