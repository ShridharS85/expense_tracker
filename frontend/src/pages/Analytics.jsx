import { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
    Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale,
    LinearScale, BarElement,
} from 'chart.js';
import {
    TrendingDown, Calendar, ChartPie, ChevronRight, FileText, Zap,
    ShoppingBag, Target, Search,
} from 'lucide-react';
import {
    formatCurrency, formatDate, formatDateShort, parseLocalDate,
    toLocalISODate, todayISO,
} from '../utils/formatDate';
import { useTheme, cssVar } from '../utils/theme';
import { categoryMeta, getExpenseCategories, CategoryIcon } from '../utils/categories';
import TransactionList from '../components/TransactionList';
import api from '../api/api';
import './Analytics.css';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const addDays = (iso, n) => { const d = parseLocalDate(iso); d.setDate(d.getDate() + n); return toLocalISODate(d); };
const daysInRange = (from, to) => Math.round((parseLocalDate(to) - parseLocalDate(from)) / 86400000) + 1;
const rangeLabel = (from, to) => `${formatDateShort(from)} – ${formatDate(to)}`;

function periodFor(mode, anchorISO) {
    const today = todayISO();
    const a = parseLocalDate(anchorISO);
    let from; let to;
    if (mode === 'week') {
        to = new Date(a);
        from = new Date(a); from.setDate(from.getDate() - 6);
    } else if (mode === 'month') {
        from = new Date(a.getFullYear(), a.getMonth(), 1);
        to = new Date(a.getFullYear(), a.getMonth() + 1, 0);
    } else {
        from = new Date(a.getFullYear(), 0, 1);
        to = new Date(a.getFullYear(), 11, 31);
    }
    let toISO = toLocalISODate(to);
    if (toISO > today) toISO = today;
    return [toLocalISODate(from), toISO];
}

function Analytics() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const theme = useTheme();
    const [expenses, setExpenses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [mode, setMode] = useState('month');
    const [from, setFrom] = useState(() => periodFor('month', todayISO())[0]);
    const [to, setTo] = useState(() => periodFor('month', todayISO())[1]);
    const [category, setCategory] = useState('All');
    const [drillCat, setDrillCat] = useState(null);
    const [selectedDay, setSelectedDay] = useState(null);
    const [sliderValue, setSliderValue] = useState(0);
    const [sliderDisabled, setSliderDisabled] = useState(true);
    const scrollRef = useRef(null);
    const dragRef = useRef(null);
    const chartKeyRef = useRef('');

    const today = todayISO();

    useEffect(() => {
        const cat = searchParams.get('category');
        if (cat) {
            const meta = categoryMeta(cat);
            setCategory(meta.key === 'OTHER' && cat !== 'OTHER' ? cat : meta.label);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        api.get('/api/expenses')
            .then((res) => setExpenses(Array.isArray(res.data) ? res.data : []))
            .catch((err) => { console.error('Failed to load expenses', err); setLoadError('Could not load expenses.'); })
            .finally(() => setLoading(false));
    }, []);

    // re-read when data reloads (custom categories live in localStorage)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const cats = useMemo(() => getExpenseCategories(), [expenses]);

    const rangeValid = from && to && from <= to;
    const statsTo = rangeValid && to > today ? today : to;

    const allExpenses = useMemo(
        () => (rangeValid ? expenses.filter((t) => t.date >= from && t.date <= statsTo) : []),
        [expenses, from, statsTo, rangeValid]);

    const filtered = useMemo(() => {
        if (category === 'All') return allExpenses;
        return allExpenses.filter((t) => categoryMeta(t.category).key === category
            || categoryMeta(t.category).label === category || t.category === category);
    }, [allExpenses, category]);

    const total = filtered.reduce((s, t) => s + Number(t.amount || 0), 0);
    const allTotal = allExpenses.reduce((s, t) => s + Number(t.amount || 0), 0);
    const days = rangeValid ? daysInRange(from, statsTo) : 0;

    const rows = useMemo(() => {
        const byCat = {};
        filtered.forEach((t) => {
            const meta = categoryMeta(t.category);
            byCat[meta.key] = byCat[meta.key] || { key: meta.key, label: meta.label, color: meta.color, amount: 0, n: 0 };
            byCat[meta.key].amount += Number(t.amount || 0);
            byCat[meta.key].n += 1;
        });
        return Object.values(byCat).sort((a, b) => b.amount - a.amount);
    }, [filtered]);

    /* Chart range: month mode shows every day of the month (future days dashed) */
    const chartRange = useMemo(() => {
        if (mode === 'month' && rangeValid) {
            const d = parseLocalDate(from);
            return [toLocalISODate(new Date(d.getFullYear(), d.getMonth(), 1)),
                toLocalISODate(new Date(d.getFullYear(), d.getMonth() + 1, 0))];
        }
        return [from, statsTo || to];
    }, [mode, from, statsTo, to, rangeValid]);

    const chartDays = rangeValid ? daysInRange(chartRange[0], chartRange[1]) : 0;
    const sliding = rangeValid && (mode === 'month' || (chartDays > 14 && chartDays <= 31));

    const dailyBuckets = useMemo(() => {
        if (!sliding || !rangeValid) return [];
        const buckets = [];
        const map = {};
        for (let d = parseLocalDate(chartRange[0]); toLocalISODate(d) <= chartRange[1]; d.setDate(d.getDate() + 1)) {
            const key = toLocalISODate(d);
            map[key] = { date: key, day: d.getDate(), wd: WEEKDAYS[d.getDay()], full: formatDate(key), v: 0, future: key > today };
            buckets.push(map[key]);
        }
        filtered.forEach((t) => { if (map[t.date]) map[t.date].v += Number(t.amount || 0); });
        return buckets;
    }, [sliding, rangeValid, chartRange, filtered, today]);

    const chartKey = `${chartRange[0]}|${chartRange[1]}|${sliding ? 'slide' : 'fit'}|${category}`;
    /* Reset the tapped day whenever the chart itself changes. */
    useEffect(() => {
        if (chartKey !== chartKeyRef.current) {
            chartKeyRef.current = chartKey;
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setSelectedDay(null);
        }
    }, [chartKey]);

    /* Non-sliding bucketed chart data (daily <=14d, weekly <=62d, monthly above) */
    const bucketChart = useMemo(() => {
        if (sliding || !rangeValid) return null;
        const buckets = [];
        const map = {};
        if (days <= 14) {
            for (let d = parseLocalDate(from); toLocalISODate(d) <= statsTo; d.setDate(d.getDate() + 1)) {
                const key = toLocalISODate(d);
                map[key] = { l: formatDateShort(key), v: 0 };
                buckets.push(map[key]);
            }
            filtered.forEach((t) => { if (map[t.date]) map[t.date].v += Number(t.amount || 0); });
        } else if (days <= 62) {
            const start = parseLocalDate(from);
            const count = Math.ceil(days / 7);
            for (let i = 0; i < count; i++) {
                const d = new Date(start); d.setDate(d.getDate() + i * 7);
                map[i] = { l: formatDateShort(toLocalISODate(d)), v: 0 };
                buckets.push(map[i]);
            }
            filtered.forEach((t) => {
                const idx = Math.floor((parseLocalDate(t.date) - start) / 604800000);
                if (map[idx]) map[idx].v += Number(t.amount || 0);
            });
        } else {
            const d = parseLocalDate(from); d.setDate(1);
            while (toLocalISODate(d) <= statsTo) {
                const key = `${d.getFullYear()}-${d.getMonth()}`;
                map[key] = { l: MONTHS[d.getMonth()], v: 0 };
                buckets.push(map[key]);
                d.setMonth(d.getMonth() + 1);
            }
            filtered.forEach((t) => {
                const dd = parseLocalDate(t.date);
                const k = `${dd.getFullYear()}-${dd.getMonth()}`;
                if (map[k]) map[k].v += Number(t.amount || 0);
            });
        }
        return buckets;
    }, [sliding, rangeValid, days, from, statsTo, filtered]);

    const chartPalette = useMemo(() => ({
        grid: cssVar('--chart-grid') || '#e8ecf4',
        tick: cssVar('--chart-tick') || '#94a3b8',
        tooltipBg: cssVar('--chart-tooltip-bg') || '#0f172a',
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }), [theme]);

    const periodMain = useMemo(() => {
        if (!rangeValid) return 'Custom range';
        if (mode === 'week') return rangeLabel(from, statsTo);
        if (mode === 'month') { const d = parseLocalDate(from); return `${MONTHS_FULL[d.getMonth()]} ${d.getFullYear()}`; }
        if (mode === 'year') return String(parseLocalDate(from).getFullYear());
        return 'Custom range';
    }, [mode, from, statsTo, rangeValid]);

    const periodSub = rangeValid ? `${rangeLabel(from, statsTo)}${mode === 'week' ? ' · 7 days' : ''}` : 'Pick any past dates below';

    const setRange = (f, t, m) => { setMode(m); setFrom(f); setTo(t); setSelectedDay(null); };

    const onMode = (m) => {
        const anchor = to || today;
        const [f, t] = periodFor(m, anchor);
        setRange(f, t, m);
    };

    const shiftPeriod = (dir) => {
        if (!rangeValid) return;
        if (mode === 'week') {
            const anchor = addDays(to, dir * 7);
            const [f, t] = periodFor('week', anchor > today ? today : anchor);
            setRange(f, t, 'week');
        } else if (mode === 'month' || mode === 'year') {
            const d = parseLocalDate(from);
            if (mode === 'month') d.setMonth(d.getMonth() + dir);
            else d.setFullYear(d.getFullYear() + dir);
            const [f, t] = periodFor(mode, toLocalISODate(d));
            setRange(f, t, mode);
        } else {
            const len = daysInRange(from, to);
            setRange(addDays(from, dir * len), addDays(to, dir * len), null);
        }
    };

    const onCustomDate = () => { setMode(null); setSelectedDay(null); };

    const syncSlider = () => {
        const sc = scrollRef.current;
        if (!sc) return;
        const max = sc.scrollWidth - sc.clientWidth;
        setSliderDisabled(max <= 0);
        setSliderValue(max > 0 ? Math.round((sc.scrollLeft / max) * 1000) : 0);
    };

    useEffect(() => { syncSlider(); });
    useEffect(() => { window.addEventListener('resize', syncSlider); return () => window.removeEventListener('resize', syncSlider); });

    const onSlider = (e) => {
        const sc = scrollRef.current;
        if (!sc) return;
        const max = sc.scrollWidth - sc.clientWidth;
        if (max > 0) sc.scrollLeft = (Number(e.target.value) / 1000) * max;
        setSliderValue(Number(e.target.value));
    };

    const onPointerDown = (e) => {
        if (!scrollRef.current?.classList.contains('sliding')) return;
        dragRef.current = { x: e.clientX, left: scrollRef.current.scrollLeft, moved: false };
    };
    const onPointerMove = (e) => {
        const drag = dragRef.current;
        if (!drag) return;
        const dx = e.clientX - drag.x;
        if (Math.abs(dx) > 4) { drag.moved = true; scrollRef.current.classList.add('dragging'); }
        if (drag.moved) scrollRef.current.scrollLeft = drag.left - dx;
    };
    const onPointerUp = () => {
        if (!dragRef.current) return;
        dragRef.current = null;
        scrollRef.current?.classList.remove('dragging');
        window.setTimeout(() => { if (dragRef.current) dragRef.current.moved = false; }, 60);
    };

    const openDrill = (catKey) => {
        setDrillCat(catKey);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    const closeDrill = () => setDrillCat(null);

    const drillList = drillCat
        ? allExpenses.filter((t) => categoryMeta(t.category).key === drillCat)
            .sort((a, b) => new Date(b.date) - new Date(a.date))
        : [];
    const drillTotal = drillList.reduce((s, t) => s + Number(t.amount || 0), 0);
    const drillMeta = drillCat ? categoryMeta(drillCat) : null;

    const biggest = filtered.length
        ? [...filtered].sort((a, b) => Number(b.amount) - Number(a.amount))[0]
        : null;

    const chartTitle = sliding || days <= 14 ? 'Daily spending' : days <= 62 ? 'Weekly spending' : 'Monthly spending';
    const chartSub = rangeValid
        ? `${rangeLabel(chartRange[0], chartRange[1])} · ${category === 'All' ? 'all categories' : category}${sliding ? ` · slide to see all ${chartDays} days` : ''}`
        : '';

    const pickedDay = selectedDay ? dailyBuckets.find((d) => d.date === selectedDay) : null;
    const maxDaily = Math.max(...dailyBuckets.map((d) => d.v), 1);

    if (loading) {
        return (
            <div className="analytics-page">
                <div className="page-header"><div><h1 className="page-heading">Analytics</h1></div></div>
                <div className="skeleton skeleton-chart" />
                <div className="skeleton skeleton-table" />
            </div>
        );
    }

    return (
        <div className="analytics-page">
            <div className="page-header">
                <div>
                    <h1 className="page-heading">Analytics</h1>
                    <p className="page-subheading">Understand where your money goes</p>
                </div>
                <button className="icon-btn" aria-label="Open reports" title="Open reports" onClick={() => navigate('/reports')}>
                    <FileText size={20} />
                </button>
            </div>

            {loadError && <div className="alert alert-error" role="alert">{loadError}</div>}

            <div className="surface-card filter-card">
                <div className="seg2 an-mode" role="group" aria-label="Analytics period">
                    {['week', 'month', 'year'].map((m) => (
                        <button key={m} data-an-mode={m} aria-pressed={mode === m} onClick={() => onMode(m)}>
                            {m.charAt(0).toUpperCase() + m.slice(1)}
                        </button>
                    ))}
                </div>
                <div className="period-nav">
                    <button className="prev" onClick={() => shiftPeriod(-1)} aria-label="Previous period"><ChevronRight size={20} /></button>
                    <div className="period-txt">
                        <div className="period-main">{periodMain}</div>
                        <div className="period-sub">{periodSub}</div>
                    </div>
                    <button onClick={() => shiftPeriod(1)} aria-label="Next period" disabled={!to || to >= today}><ChevronRight size={20} /></button>
                </div>
                <p className="filter-lab">Date range</p>
                <div className="date-row">
                    <div className="date-field"><label htmlFor="anFrom">From</label><input id="anFrom" type="date" aria-label="Analytics from date" value={from} onChange={(e) => { setFrom(e.target.value); onCustomDate(); }} /></div>
                    <span className="to" aria-hidden="true">→</span>
                    <div className="date-field"><label htmlFor="anTo">To</label><input id="anTo" type="date" aria-label="Analytics to date" value={to} onChange={(e) => { setTo(e.target.value); onCustomDate(); }} /></div>
                </div>
                <p className="filter-lab">Category</p>
                <div className="chip-row" role="group" aria-label="Analytics category filter">
                    <button data-an-cat="All" aria-pressed={category === 'All'} onClick={() => setCategory('All')}>All</button>
                    {cats.map((c) => (
                        <button key={c.key} aria-pressed={category === c.key || category === c.label} onClick={() => setCategory(c.key)}>
                            {c.label}
                        </button>
                    ))}
                </div>
                <div className="filter-err" role="alert">
                    {!rangeValid ? 'Choose a valid date range — From must be on or before To.' : ''}
                </div>
            </div>

            {drillCat && drillMeta ? (
                <div className="drill-view">
                    <button className="back-btn" onClick={closeDrill}><ChevronRight size={16} /> All categories</button>
                    <div className="surface-card">
                        <div className="drill-head">
                            <span className="tic" style={{ background: drillMeta.soft, color: drillMeta.color }}>
                                <CategoryIcon icon={drillMeta.icon} size={24} />
                            </span>
                            <div><h2>{drillMeta.label}</h2><p>{rangeValid ? rangeLabel(from, statsTo) : ''}</p></div>
                            <div className="total"><div className="a">{formatCurrency(drillTotal)}</div><div className="b">total spent</div></div>
                        </div>
                        <div className="dashboard-cards drill-stats">
                            <div className="surface-card stat-card">
                                <div className="k"><span className="chip r"><FileText size={16} /></span>Transactions</div>
                                <div className="v">{drillList.length}</div>
                                <div className="d mut">in this range</div>
                            </div>
                            <div className="surface-card stat-card">
                                <div className="k"><span className="chip i"><Calendar size={16} /></span>Average</div>
                                <div className="v">{formatCurrency(drillList.length ? drillTotal / drillList.length : 0)}</div>
                                <div className="d mut">per transaction</div>
                            </div>
                            <div className="surface-card stat-card">
                                <div className="k"><span className="chip g"><ChartPie size={16} /></span>Share</div>
                                <div className="v">{allTotal ? Math.round((drillTotal / allTotal) * 100) : 0}%</div>
                                <div className="d mut">of spending in range</div>
                            </div>
                        </div>
                    </div>
                    <div className="surface-card drill-list-card">
                        <div className="card-head"><div><h3>What you spent on {drillMeta.label}</h3><div className="sub">{drillList.length ? `${drillList.length} ${drillList.length === 1 ? 'expense' : 'expenses'} · latest first` : `No ${drillMeta.label} expenses in this date range`}</div></div></div>
                        <TransactionList transactions={drillList.map((t) => ({ ...t, type: 'expense' }))} emptyText="Nothing here — try a wider date range above." />
                    </div>
                </div>
            ) : (
                <div className="an-main">
                    <div className="dashboard-cards">
                        <div className="surface-card stat-card">
                            <div className="k"><span className="chip r"><TrendingDown size={16} /></span>Total spent</div>
                            <div className="v">{formatCurrency(total)}</div>
                            <div className="d mut">{rangeValid ? rangeLabel(from, statsTo) : ''}{category !== 'All' ? ` · ${categoryMeta(category).label}` : ''}</div>
                        </div>
                        <div className="surface-card stat-card">
                            <div className="k"><span className="chip i"><Calendar size={16} /></span>Daily average</div>
                            <div className="v">{formatCurrency(days ? total / days : 0)}</div>
                            <div className="d mut">per day · {days} {days === 1 ? 'day' : 'days'}</div>
                        </div>
                        <div className="surface-card stat-card">
                            <div className="k"><span className="chip g"><ChartPie size={16} /></span>Top category</div>
                            <div className="v">{rows.length ? rows[0].label : '—'}</div>
                            <div className="d mut">{rows.length ? `${allTotal ? Math.round((rows[0].amount / allTotal) * 100) : 0}% of spending in range` : 'no spending in range'}</div>
                        </div>
                    </div>

                    <div className="surface-card chart-card">
                        <div className="card-head"><div><h3>{chartTitle}</h3><div className="sub">{chartSub}</div></div></div>
                        {!rangeValid ? (
                            <div className="empty">Pick a valid date range above.</div>
                        ) : filtered.length === 0 ? (
                            <div className="empty">No spending for these filters.</div>
                        ) : sliding ? (
                            <>
                                <div
                                    className="chart-scroll sliding" ref={scrollRef} tabIndex={0}
                                    aria-label="Spending graph — slide sideways to see every day"
                                    onScroll={syncSlider}
                                    onMouseDown={onPointerDown} onMouseMove={onPointerMove} onMouseUp={onPointerUp} onMouseLeave={onPointerUp}
                                >
                                    <div className="bars slide" style={{ height: 200 }}>
                                        {dailyBuckets.map((d) => {
                                            const h = Math.max(6, Math.round((d.v / maxDaily) * 100));
                                            const sel = d.date === selectedDay;
                                            return (
                                                <button
                                                    type="button" key={d.date}
                                                    className={`col${d.future ? ' future' : ''}${sel ? ' selected' : ''}`}
                                                    data-an-day={d.date} aria-pressed={sel}
                                                    aria-label={`${d.full}, ${d.future ? 'upcoming' : `spent ${formatCurrency(d.v)}`}`}
                                                    onClick={() => { if (!dragRef.current?.moved) setSelectedDay(d.date); }}
                                                >
                                                    <span className={`bar${d.v > 0 && d.v === maxDaily ? ' hot' : ''}`} style={{ height: `${h}%` }}>
                                                        <span className="tip">{formatCurrency(d.v)}</span>
                                                    </span>
                                                    <span className="lab"><b>{d.day}</b><small>{d.wd}</small></span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                                <div className="chart-readout">
                                    {pickedDay
                                        ? <><strong>{pickedDay.full}</strong> · {pickedDay.future ? 'upcoming — no spending yet' : pickedDay.v > 0 ? `${formatCurrency(pickedDay.v)} spent` : 'no spending'}</>
                                        : 'Slide the graph or drag the slider · tap a day to see its total'}
                                </div>
                                <div className="chart-slider">
                                    <span className="end">{formatDateShort(chartRange[0])}</span>
                                    <input type="range" min="0" max="1000" step="1" value={sliderValue} disabled={sliderDisabled} onChange={onSlider} aria-label="Slide the graph to see all days of the month" />
                                    <span className="end">{formatDateShort(chartRange[1])}</span>
                                </div>
                            </>
                        ) : (
                            <div className="chart-container">
                                <Bar
                                    data={{
                                        labels: bucketChart.map((b) => b.l),
                                        datasets: [{
                                            data: bucketChart.map((b) => b.v),
                                            backgroundColor: bucketChart.map((b) => (b.v === Math.max(...bucketChart.map((x) => x.v)) && b.v > 0 ? '#4f46e5' : '#eeecff')),
                                            hoverBackgroundColor: '#4f46e5',
                                            borderRadius: 8, borderSkipped: false, maxBarThickness: 34,
                                        }],
                                    }}
                                    options={{
                                        responsive: true, maintainAspectRatio: false,
                                        plugins: {
                                            legend: { display: false },
                                            tooltip: {
                                                backgroundColor: chartPalette.tooltipBg, padding: 12, cornerRadius: 10, displayColors: false,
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

                    <div className="chart-grid">
                        <div className="surface-card">
                            <div className="card-head"><div><h3>Category breakdown</h3><div className="sub">{filtered.length ? 'Tap a category to see its spending' : 'No spending for these filters'}</div></div></div>
                            {rows.length === 0 ? (
                                <div className="empty">No spending in this range.</div>
                            ) : (
                                <div className="donut-wrap">
                                    <div className="donut-box">
                                        <Doughnut
                                            data={{ labels: rows.map((r) => r.label), datasets: [{ data: rows.map((r) => r.amount), backgroundColor: rows.map((r) => r.color), borderWidth: 3, borderColor: cssVar('--surface') || '#ffffff', hoverOffset: 8 }] }}
                                            options={{
                                                responsive: true, maintainAspectRatio: false, cutout: '68%',
                                                plugins: {
                                                    legend: { display: false },
                                                    tooltip: {
                                                        backgroundColor: chartPalette.tooltipBg, padding: 12, cornerRadius: 10, displayColors: false,
                                                        callbacks: { label: (c) => ` ${c.label}: ${formatCurrency(c.raw)}` },
                                                    },
                                                },
                                            }}
                                        />
                                        <div className="donut-centre"><div className="a">{formatCurrency(total)}</div><div className="b">spent</div></div>
                                    </div>
                                    <div className="legend">
                                        {rows.slice(0, 5).map((r) => (
                                            <button key={r.key} className="li" onClick={() => openDrill(r.key)} aria-label={`See ${r.label} spending`}>
                                                <span className="sw" style={{ background: r.color }} />{r.label}
                                                <span className="pc">{total ? Math.round((r.amount / total) * 100) : 0}%</span>
                                                <ChevronRight size={14} style={{ color: 'var(--text-4)' }} />
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="surface-card">
                            <div className="card-head"><div><h3>Insights</h3><div className="sub">For the selected filters</div></div></div>
                            <div className="insights">
                                {rows.length === 0 ? (
                                    <div className="insight">
                                        <span className="chip i"><Search size={20} /></span>
                                        <div><div className="a">Nothing spent here</div><div className="b">No expenses match this date range and category. Widen the dates or pick All categories.</div></div>
                                    </div>
                                ) : (
                                    <>
                                        <div className="insight">
                                            <span className="chip r"><Zap size={20} /></span>
                                            <div><div className="a">{rows[0].label} is your biggest cost</div><div className="b">{formatCurrency(rows[0].amount)} across {rows[0].n} {rows[0].n === 1 ? 'transaction' : 'transactions'} — {allTotal ? Math.round((rows[0].amount / allTotal) * 100) : 0}% of spending in this range.</div></div>
                                        </div>
                                        {biggest && (
                                            <div className="insight">
                                                <span className="chip i"><ShoppingBag size={20} /></span>
                                                <div><div className="a">Biggest single spend: {formatCurrency(biggest.amount)}</div><div className="b">{biggest.description} ({categoryMeta(biggest.category).label}) on {formatDate(biggest.date)}, paid by {biggest.paymentMethod || '—'}.</div></div>
                                            </div>
                                        )}
                                        <div className="insight">
                                            <span className="chip g"><Target size={20} /></span>
                                            <div><div className="a">{filtered.length} {filtered.length === 1 ? 'transaction' : 'transactions'} in this view</div><div className="b">Average {formatCurrency(filtered.length ? total / filtered.length : 0)} per transaction, {formatCurrency(days ? total / days : 0)} per day over {days} {days === 1 ? 'day' : 'days'}.</div></div>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="surface-card">
                        <div className="card-head"><div><h3>Categories</h3><div className="sub">Tap a category to see everything you spent on it</div></div></div>
                        {rows.length === 0 ? (
                            <div className="empty">No categories to show for these filters.</div>
                        ) : rows.map((row) => (
                            <button key={row.key} className="cat-row" onClick={() => openDrill(row.key)} aria-label={`See what you spent on ${row.label}`}>
                                <span className="tic" style={{ background: categoryMeta(row.key).soft, color: row.color }}>
                                    <CategoryIcon icon={categoryMeta(row.key).icon} size={20} />
                                </span>
                                <span className="tt">
                                    <span className="a">{row.label}</span><br />
                                    <span className="b">{row.n} {row.n === 1 ? 'transaction' : 'transactions'} · avg {formatCurrency(row.n ? row.amount / row.n : 0)}</span>
                                </span>
                                <span className="v">
                                    <span className="a">{formatCurrency(row.amount)}</span><br />
                                    <span className="b">{allTotal ? Math.round((row.amount / allTotal) * 100) : 0}% of range</span>
                                </span>
                                <ChevronRight size={16} className="chev" />
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

export default Analytics;
