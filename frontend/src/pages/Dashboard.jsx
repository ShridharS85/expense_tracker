import { useState, useEffect, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
    Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale,
    LinearScale, BarElement,
} from 'chart.js';
import {
    TrendingUp, TrendingDown, Target, Eye, EyeOff, Bell, Search, CheckCircle2,
} from 'lucide-react';
import { formatCurrency, formatDateShort, parseLocalDate, toLocalISODate } from '../utils/formatDate';
import { useTheme, cssVar } from '../utils/theme';
import { categoryMeta, getCustomCategories } from '../utils/categories';
import {
    DEFAULT_CUSTOM_CATEGORY_BUDGET, getBudgets, setBudgetTotal, setCategoryBudget,
} from '../utils/budgets';
import { useAuth } from '../context/AuthContext';
import TransactionList from '../components/TransactionList';
import EmptyState from '../components/EmptyState';
import api from '../api/api';
import './Dashboard.css';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function monthRange(offset = 0) {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const last = new Date(now.getFullYear(), now.getMonth() + offset + 1, 0);
    return { from: toLocalISODate(first), to: toLocalISODate(last), label: `${MONTHS[first.getMonth()]} ${first.getFullYear()}` };
}

function Dashboard() {
    const theme = useTheme();
    const { user } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const [dashboard, setDashboard] = useState(null);
    const [expenses, setExpenses] = useState([]);
    const [incomes, setIncomes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [balanceHidden, setBalanceHidden] = useState(false);
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('all');
    const [budgets, setBudgetsState] = useState(getBudgets());
    const [editingBudget, setEditingBudget] = useState(false);
    const [budgetInput, setBudgetInput] = useState('');
    const [editingCategoryBudget, setEditingCategoryBudget] = useState('');
    const [categoryBudgetInput, setCategoryBudgetInput] = useState('');
    const [categoryBudgetError, setCategoryBudgetError] = useState('');
    const [savedNote, setSavedNote] = useState(location.state?.saved || '');

    useEffect(() => {
        if (savedNote) {
            const t = window.setTimeout(() => setSavedNote(''), 3500);
            return () => window.clearTimeout(t);
        }
    }, [savedNote]);

    useEffect(() => {
        let cancelled = false;
        Promise.all([
            api.get('/api/dashboard'),
            api.get('/api/expenses'),
            api.get('/api/income'),
        ]).then(([dashRes, expRes, incRes]) => {
            if (cancelled) return;
            setDashboard(dashRes.data);
            setExpenses(Array.isArray(expRes.data) ? expRes.data : []);
            setIncomes(Array.isArray(incRes.data) ? incRes.data : []);
        }).catch((err) => {
            if (cancelled) return;
            console.error('Failed to load dashboard', err);
            setLoadError('Could not load your data. Pull to retry.');
        }).finally(() => {
            if (!cancelled) setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, []);

    const { from: monthFrom, to: monthTo, label: monthLabel } = useMemo(() => monthRange(0), []);
    const prev = useMemo(() => monthRange(-1), []);

    const monthExpenses = useMemo(
        () => expenses.filter((e) => e.date >= monthFrom && e.date <= monthTo),
        [expenses, monthFrom, monthTo]);
    const monthIncomes = useMemo(
        () => incomes.filter((i) => i.date >= monthFrom && i.date <= monthTo),
        [incomes, monthFrom, monthTo]);
    const prevExpenses = useMemo(
        () => expenses.filter((e) => e.date >= prev.from && e.date <= prev.to),
        [expenses, prev]);
    const prevIncomes = useMemo(
        () => incomes.filter((i) => i.date >= prev.from && i.date <= prev.to),
        [incomes, prev]);

    const sum = (list) => list.reduce((s, x) => s + Number(x.amount ?? 0), 0);
    const monthIncome = sum(monthIncomes);
    const monthExpense = sum(monthExpenses);
    const monthSaved = monthIncome - monthExpense;
    const balance = Number(dashboard?.balance ?? (monthIncome - monthExpense));
    const prevIncome = sum(prevIncomes);
    const prevExpense = sum(prevExpenses);

    const pctChange = (cur, old) => {
        if (!old) return null;
        return ((cur - old) / old) * 100;
    };
    const incChange = pctChange(monthIncome, prevIncome);
    const expChange = pctChange(monthExpense, prevExpense);
    const budgetLeft = budgets.total - monthExpense;

    /* Spending this week — last 7 days ending today */
    const weekData = useMemo(() => {
        const days = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            days.push(toLocalISODate(d));
        }
        const byDay = {};
        expenses.forEach((e) => { if (byDay[e.date] !== undefined || days.includes(e.date)) byDay[e.date] = (byDay[e.date] || 0) + Number(e.amount || 0); });
        return {
            labels: days.map((d) => { const dt = parseLocalDate(d); return `${dt.getDate()} ${MONTHS[dt.getMonth()]}`; }),
            values: days.map((d) => byDay[d] || 0),
            range: `${formatDateShort(days[0])} – ${formatDateShort(days[6])}`,
        };
    }, [expenses]);

    /* Where it went — current-month expenses by category */
    const catRows = useMemo(() => {
        const byCat = {};
        monthExpenses.forEach((e) => {
            const meta = categoryMeta(e.category);
            const key = meta.key;
            byCat[key] = byCat[key] || { key, label: meta.label, color: meta.color, amount: 0 };
            byCat[key].amount += Number(e.amount || 0);
        });
        return Object.values(byCat).sort((a, b) => b.amount - a.amount);
    }, [monthExpenses]);

    const recentTransactions = useMemo(() => {
        const all = [
            ...expenses.map((e) => ({ ...e, type: 'expense' })),
            ...incomes.map((i) => ({ ...i, type: 'income' })),
        ].sort((a, b) => new Date(b.date) - new Date(a.date));
        const q = search.trim().toLowerCase();
        return all.filter((t) => {
            if (filter === 'income' && t.type !== 'income') return false;
            if (filter === 'expense' && t.type !== 'expense') return false;
            if (q && !(String(t.description || '').toLowerCase().includes(q)
                || String(t.category || '').toLowerCase().includes(q))) return false;
            return true;
        });
    }, [expenses, incomes, search, filter]);

    const chartPalette = useMemo(() => ({
        grid: cssVar('--chart-grid') || '#e8ecf4',
        tick: cssVar('--chart-tick') || '#94a3b8',
        tooltipBg: cssVar('--chart-tooltip-bg') || '#0f172a',
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }), [theme]);

    const firstName = (user?.name || '').split(' ')[0] || 'there';

    const saveBudgetTotal = () => {
        const value = parseFloat(budgetInput);
        if (value > 0) {
            setBudgetsState(setBudgetTotal(value));
        }
        setEditingBudget(false);
    };

    const saveCategoryBudget = (category) => {
        const value = Number(categoryBudgetInput);
        if (!Number.isFinite(value) || value <= 0) {
            setCategoryBudgetError('Enter a budget greater than zero.');
            return;
        }

        setBudgetsState(setCategoryBudget(category, value));
        setEditingCategoryBudget('');
        setCategoryBudgetError('');
    };

    const editRecentTransaction = (transaction) => {
        navigate(transaction.type === 'income' ? '/income' : '/expenses', {
            state: { editTransactionId: transaction.id },
        });
    };

    if (loading) {
        return (
            <div className="dashboard">
                <div className="page-header"><div><h1 className="page-heading">Overview</h1></div></div>
                <div className="dashboard-cards">{[0, 1, 2].map((i) => <div key={i} className="skeleton skeleton-stat" />)}</div>
                <div className="skeleton skeleton-chart" />
                <div className="skeleton skeleton-table" />
            </div>
        );
    }

    const weekMax = Math.max(...weekData.values, 1);
    const weekChartData = {
        labels: weekData.labels,
        datasets: [{
            data: weekData.values,
            backgroundColor: weekData.values.map((v) => (v === weekMax && v > 0 ? '#4f46e5' : '#eeecff')),
            hoverBackgroundColor: '#4f46e5',
            borderRadius: 8,
            borderSkipped: false,
            maxBarThickness: 34,
        }],
    };
    const donutData = {
        labels: catRows.map((r) => r.label),
        datasets: [{
            data: catRows.map((r) => r.amount),
            backgroundColor: catRows.map((r) => r.color),
            borderWidth: 3,
            borderColor: cssVar('--surface') || '#ffffff',
            hoverOffset: 8,
        }],
    };
    const customCategoryNames = new Map();
    getCustomCategories('expense').forEach(({ name }) => {
        const normalized = String(name ?? '').trim();
        if (normalized) customCategoryNames.set(normalized.toLowerCase(), normalized);
    });
    monthExpenses.forEach((expense) => {
        const category = String(expense.category ?? '').trim();
        if (category && categoryMeta(category).custom) {
            customCategoryNames.set(category.toLowerCase(), category);
        }
    });
    const budgetRows = Object.entries(budgets.byCategory).map(([key, budget]) => ({
        key,
        budget: Number(budget),
        custom: customCategoryNames.has(key.toLowerCase()),
    }));
    customCategoryNames.forEach((name) => {
        if (!budgetRows.some((row) => row.key.toLowerCase() === name.toLowerCase())) {
            budgetRows.push({ key: name, budget: DEFAULT_CUSTOM_CATEGORY_BUDGET, custom: true });
        }
    });

    return (
        <div className="dashboard">
            <div className="page-header">
                <div>
                    <h1 className="page-heading">Hello, {firstName}</h1>
                    <p className="page-subheading">Here&rsquo;s your money at a glance · {monthLabel}</p>
                </div>
                <button className="icon-btn" aria-label="Notifications" title="Budget alerts" onClick={() => navigate('/reports')}>
                    <Bell size={20} />
                    {monthExpense > budgets.total * 0.8 && <span className="pip" />}
                </button>
            </div>

            {savedNote && (
                <div className="alert alert-success" role="status"><CheckCircle2 size={18} /><span>{savedNote}</span></div>
            )}
            {loadError && <div className="alert alert-error" role="alert">{loadError}</div>}

            <div className="balance-hero">
                <div className="lbl">Total balance
                    <button onClick={() => setBalanceHidden((v) => !v)} aria-label={balanceHidden ? 'Show balance' : 'Hide balance'} style={{ color: '#fff', display: 'grid', placeItems: 'center' }}>
                        {balanceHidden ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                </div>
                <div className="amt">{balanceHidden ? '₹ ••••••' : formatCurrency(balance)}</div>
                <div className="row">
                    <div><div className="k"><TrendingUp size={14} /> Income · {MONTHS[new Date().getMonth()]}</div><div className="v">{formatCurrency(monthIncome)}</div></div>
                    <div><div className="k"><TrendingDown size={14} /> Expenses · {MONTHS[new Date().getMonth()]}</div><div className="v">{formatCurrency(monthExpense)}</div></div>
                    <div><div className="k"><Target size={14} /> Saved</div><div className="v">{formatCurrency(monthSaved)}</div></div>
                </div>
            </div>

            <div className="dashboard-cards">
                <div className="surface-card stat-card">
                    <div className="k"><span className="chip g"><TrendingUp size={16} /></span>Income</div>
                    <div className="v">{formatCurrency(monthIncome)}</div>
                    <div className={`d ${incChange === null ? 'mut' : incChange >= 0 ? 'up' : 'down'}`}>
                        {incChange === null ? 'No income last month' : `${incChange >= 0 ? '▲' : '▼'} ${Math.abs(incChange).toFixed(1)}% vs ${prev.label}`}
                    </div>
                </div>
                <div className="surface-card stat-card">
                    <div className="k"><span className="chip r"><TrendingDown size={16} /></span>Expenses</div>
                    <div className="v">{formatCurrency(monthExpense)}</div>
                    <div className={`d ${expChange === null ? 'mut' : expChange <= 0 ? 'up' : 'down'}`}>
                        {expChange === null ? 'No spending last month' : `${expChange <= 0 ? '▼' : '▲'} ${Math.abs(expChange).toFixed(1)}% vs ${prev.label}`}
                    </div>
                </div>
                <div className="surface-card stat-card">
                    <div className="k"><span className="chip i"><Target size={16} /></span>Budget left</div>
                    <div className="v">{formatCurrency(budgetLeft)}</div>
                    <div className="d mut">of {formatCurrency(budgets.total)} monthly budget</div>
                </div>
            </div>

            <div className="chart-grid">
                <div className="surface-card">
                    <div className="card-head">
                        <div><h3>Spending this week</h3><div className="sub">{weekData.range}</div></div>
                        <Link className="link" to="/analytics">View all</Link>
                    </div>
                    {weekData.values.every((v) => v === 0) ? (
                        <div className="empty">No spending this week yet.</div>
                    ) : (
                        <div className="chart-container">
                            <Bar
                                data={weekChartData}
                                options={{
                                    responsive: true, maintainAspectRatio: false,
                                    plugins: {
                                        legend: { display: false },
                                        tooltip: {
                                            backgroundColor: chartPalette.tooltipBg, padding: 12, cornerRadius: 10,
                                            displayColors: false,
                                            callbacks: { label: (c) => ` ${formatCurrency(c.raw)}` },
                                        },
                                    },
                                    scales: {
                                        x: { grid: { display: false }, ticks: { color: chartPalette.tick, font: { size: 11 } } },
                                        y: { beginAtZero: true, grid: { color: chartPalette.grid }, border: { display: false }, ticks: { color: chartPalette.tick, font: { size: 11 }, maxTicksLimit: 5 } },
                                    },
                                }}
                            />
                        </div>
                    )}
                </div>

                <div className="surface-card">
                    <div className="card-head"><div><h3>Where it went</h3><div className="sub">Expenses by category · {monthLabel}</div></div></div>
                    {catRows.length === 0 ? (
                        <div className="empty">No expenses this month yet.</div>
                    ) : (
                        <div className="donut-wrap">
                            <div className="donut-box">
                                <Doughnut
                                    data={donutData}
                                    options={{
                                        responsive: true, maintainAspectRatio: false, cutout: '68%',
                                        plugins: {
                                            legend: { display: false },
                                            tooltip: {
                                                backgroundColor: chartPalette.tooltipBg, padding: 12, cornerRadius: 10,
                                                displayColors: false,
                                                callbacks: { label: (c) => ` ${c.label}: ${formatCurrency(c.raw)}` },
                                            },
                                        },
                                    }}
                                />
                                <div className="donut-centre"><div className="a">{formatCurrency(monthExpense)}</div><div className="b">spent</div></div>
                            </div>
                            <div className="legend">
                                {catRows.slice(0, 5).map((r) => (
                                    <button
                                        key={r.key}
                                        className="li"
                                        onClick={() => navigate(`/analytics?category=${encodeURIComponent(r.key)}`)}
                                        aria-label={`See ${r.label} spending`}
                                    >
                                        <span className="sw" style={{ background: r.color }} />
                                        {r.label}
                                        <span className="pc">{monthExpense ? Math.round((r.amount / monthExpense) * 100) : 0}%</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <div className="chart-grid">
                <div className="surface-card">
                    <div className="card-head"><div><h3>Recent transactions</h3><div className="sub">Latest activity first</div></div></div>
                    <div className="search"><Search size={16} /><input value={search} onChange={(e) => setSearch(e.target.value)} type="text" placeholder="Search transactions…" aria-label="Search transactions" /></div>
                    <div className="filters">
                        {['all', 'income', 'expense'].map((f) => (
                            <button key={f} data-filter={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                                {f === 'all' ? 'All' : f === 'income' ? 'Income' : 'Expenses'}
                            </button>
                        ))}
                    </div>
                    {recentTransactions.length === 0 ? (
                        <EmptyState
                            title="No transactions yet"
                            description="Add some income or expenses to see your recent activity here."
                        />
                    ) : (
                        <>
                            <TransactionList
                                transactions={recentTransactions.slice(0, 15)}
                                onTransactionClick={editRecentTransaction}
                            />
                            {recentTransactions.length > 15 && (
                                <div className="more-note">Showing latest 15 of {recentTransactions.length} transactions</div>
                            )}
                        </>
                    )}
                </div>

                <div className="surface-card">
                    <div className="card-head">
                        <div>
                            <h3>Monthly budget</h3>
                            <div className="sub">{formatCurrency(monthExpense)} of {formatCurrency(budgets.total)} used</div>
                        </div>
                        {editingBudget ? (
                            <span className="budget-edit">
                                <input
                                    type="number" min="1" value={budgetInput}
                                    onChange={(e) => setBudgetInput(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') saveBudgetTotal(); }}
                                    aria-label="Monthly budget total" autoFocus
                                />
                                <button className="btn btn-primary btn-sm" onClick={saveBudgetTotal}>Save</button>
                            </span>
                        ) : (
                            <button className="link" onClick={() => { setBudgetInput(String(budgets.total)); setEditingBudget(true); }}>Edit</button>
                        )}
                    </div>
                    <div className="prog"><i style={{ width: `${Math.min(100, Math.round((monthExpense / budgets.total) * 100))}%`, background: 'linear-gradient(90deg,#6d5cff,#4f46e5)' }} /></div>
                    {budgetRows.map(({ key, budget: configuredBudget, custom }) => {
                        const meta = categoryMeta(key);
                        const budget = Number.isFinite(configuredBudget) && configuredBudget > 0
                            ? configuredBudget
                            : DEFAULT_CUSTOM_CATEGORY_BUDGET;
                        const spent = monthExpenses
                            .filter((e) => String(e.category ?? '').trim().toLowerCase() === key.toLowerCase()
                                || categoryMeta(e.category).key.toLowerCase() === key.toLowerCase())
                            .reduce((s, e) => s + Number(e.amount || 0), 0);
                        const pc = Math.min(100, Math.round((spent / budget) * 100));
                        return (
                            <div className="budget-row" key={key}>
                                <div className="top">
                                    <span>{meta.label}</span>
                                    <span>
                                        {formatCurrency(spent)} / {formatCurrency(budget)}
                                        {custom && editingCategoryBudget !== key && (
                                            <button
                                                type="button"
                                                className="budget-category-trigger"
                                                onClick={() => {
                                                    setEditingCategoryBudget(key);
                                                    setCategoryBudgetInput(String(budget));
                                                    setCategoryBudgetError('');
                                                }}
                                                aria-label={`Edit ${meta.label} monthly budget`}
                                            >
                                                Edit
                                            </button>
                                        )}
                                    </span>
                                </div>
                                {custom && editingCategoryBudget === key && (
                                    <>
                                        <div className="budget-edit budget-category-edit">
                                            <input
                                                type="number"
                                                min="1"
                                                step="1"
                                                value={categoryBudgetInput}
                                                onChange={(e) => setCategoryBudgetInput(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') saveCategoryBudget(key);
                                                    if (e.key === 'Escape') setEditingCategoryBudget('');
                                                }}
                                                aria-label={`${meta.label} monthly budget amount`}
                                            />
                                            <button className="btn btn-primary btn-sm" onClick={() => saveCategoryBudget(key)}>Save</button>
                                            <button className="btn btn-secondary btn-sm" onClick={() => setEditingCategoryBudget('')}>Cancel</button>
                                        </div>
                                        {categoryBudgetError && <div className="budget-category-error" role="alert">{categoryBudgetError}</div>}
                                    </>
                                )}
                                <div className="prog"><i style={{ width: `${pc}%`, background: meta.color }} /></div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

export default Dashboard;
