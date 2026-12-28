import { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Doughnut } from 'react-chartjs-2';
import {
    Chart as ChartJS, ArcElement, Tooltip, Legend,
} from 'chart.js';
import {
    TrendingUp, TrendingDown, Target, Eye, EyeOff, Search, CheckCircle2,
} from 'lucide-react';
import { formatCurrency, toLocalISODate } from '../utils/formatDate';
import { useTheme, cssVar } from '../utils/theme';
import { categoryMeta } from '../utils/categories';
import { useAuth } from '../context/AuthContext';
import TransactionList from '../components/TransactionList';
import EmptyState from '../components/EmptyState';
import api from '../api/api';
import './Dashboard.css';

ChartJS.register(ArcElement, Tooltip, Legend);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function monthRangeFor(year, monthIndex) {
    if (monthIndex === 'all') {
        const first = new Date(year, 0, 1);
        const last = new Date(year, 11, 31);
        return { from: toLocalISODate(first), to: toLocalISODate(last), label: `Entire year ${year}` };
    }
    const first = new Date(year, monthIndex, 1);
    const last = new Date(year, monthIndex + 1, 0);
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
    const [savedNote, setSavedNote] = useState(location.state?.saved || '');
    const now = new Date();
    const [selectedYear, setSelectedYear] = useState(now.getFullYear());
    const [selectedMonth, setSelectedMonth] = useState('all');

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

    const { from: monthFrom, to: monthTo, label: monthLabel } = useMemo(
        () => monthRangeFor(selectedYear, selectedMonth),
        [selectedYear, selectedMonth]);
    const prev = useMemo(() => {
        if (selectedMonth === 'all') {
            return monthRangeFor(selectedYear - 1, 'all');
        }
        const date = new Date(selectedYear, selectedMonth - 1, 1);
        return monthRangeFor(date.getFullYear(), date.getMonth());
    }, [selectedYear, selectedMonth]);
    const availableYears = useMemo(() => {
        const years = new Set([new Date().getFullYear()]);
        [...expenses, ...incomes].forEach((item) => {
            const year = Number(String(item.date || '').slice(0, 4));
            if (year) years.add(year);
        });
        return [...years].sort((a, b) => b - a);
    }, [expenses, incomes]);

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
        ].filter((t) => t.date >= monthFrom && t.date <= monthTo)
            .sort((a, b) => new Date(b.date) - new Date(a.date));
        const q = search.trim().toLowerCase();
        return all.filter((t) => {
            if (filter === 'income' && t.type !== 'income') return false;
            if (filter === 'expense' && t.type !== 'expense') return false;
            if (q && !(String(t.description || '').toLowerCase().includes(q)
                || String(t.category || '').toLowerCase().includes(q))) return false;
            return true;
        });
    }, [expenses, incomes, search, filter, monthFrom, monthTo]);

    const chartPalette = useMemo(() => ({
        grid: cssVar('--chart-grid') || '#e8ecf4',
        tick: cssVar('--chart-tick') || '#94a3b8',
        tooltipBg: cssVar('--chart-tooltip-bg') || '#0f172a',
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }), [theme]);

    const firstName = (user?.name || '').split(' ')[0] || 'there';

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
    return (
        <div className="dashboard">
            <div className="page-header">
                <div>
                    <h1 className="page-heading">Hello, {firstName}</h1>
                    <p className="page-subheading">Here&rsquo;s your money at a glance · {monthLabel}</p>
                </div>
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
            </div>

            <div className="dashboard-period">
                <div>
                    <span>Month</span>
                    <select
                        aria-label="Dashboard month"
                        value={selectedMonth}
                        onChange={(e) => setSelectedMonth(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                    >
                        <option value="all">All months</option>
                        {MONTHS.map((month, index) => <option key={month} value={index}>{month}</option>)}
                    </select>
                </div>
                <div>
                    <span>Year</span>
                    <select aria-label="Dashboard year" value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))}>
                        {availableYears.map((year) => <option key={year} value={year}>{year}</option>)}
                    </select>
                </div>
            </div>

            <div className="dashboard-cards">
                <div className="surface-card stat-card">
                    <div className="k"><span className="chip g"><TrendingUp size={16} /></span>Income</div>
                    <div className="v">{formatCurrency(monthIncome)}</div>
                    <div className={`d ${incChange === null ? 'mut' : incChange >= 0 ? 'up' : 'down'}`}>
                        {incChange === null
                            ? `No income in ${selectedMonth === 'all' ? 'the previous year' : 'the previous month'}`
                            : `${incChange >= 0 ? '▲' : '▼'} ${Math.abs(incChange).toFixed(1)}% vs ${prev.label}`}
                    </div>
                </div>
                <div className="surface-card stat-card">
                    <div className="k"><span className="chip r"><TrendingDown size={16} /></span>Expenses</div>
                    <div className="v">{formatCurrency(monthExpense)}</div>
                    <div className={`d ${expChange === null ? 'mut' : expChange <= 0 ? 'up' : 'down'}`}>
                        {expChange === null
                            ? `No spending in ${selectedMonth === 'all' ? 'the previous year' : 'the previous month'}`
                            : `${expChange <= 0 ? '▼' : '▲'} ${Math.abs(expChange).toFixed(1)}% vs ${prev.label}`}
                    </div>
                </div>
                <div className="surface-card stat-card">
                    <div className="k"><span className="chip i"><Target size={16} /></span>Saved</div>
                    <div className="v">{formatCurrency(monthSaved)}</div>
                    <div className="d mut">for {monthLabel}</div>
                </div>
            </div>

            <div className="chart-grid dashboard-category-grid">
                <div className="surface-card">
                    <div className="card-head">
                        <div><h3>Where it went</h3><div className="sub">Expenses by category · {monthLabel}</div></div>
                        <div className="where-period">
                            <select
                                aria-label="Where it went month"
                                value={selectedMonth}
                                onChange={(e) => setSelectedMonth(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                            >
                                <option value="all">All months</option>
                                {MONTHS.map((month, index) => <option key={month} value={index}>{month}</option>)}
                            </select>
                            <select aria-label="Where it went year" value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))}>
                                {availableYears.map((year) => <option key={year} value={year}>{year}</option>)}
                            </select>
                        </div>
                    </div>
                    {catRows.length === 0 ? (
                        <div className="empty">No expenses for this period yet.</div>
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

            <div className="surface-card dashboard-recent-card">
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
        </div>
    );
}

export default Dashboard;
