import { useState, useEffect, useMemo } from 'react';
import { Bar } from 'react-chartjs-2';
import {
    Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend,
} from 'chart.js';
import {
    TrendingUp, TrendingDown, Target, FileText, Download, Loader2, Check, FileSearch,
} from 'lucide-react';
import { formatCurrency, formatDate, formatDateShort, parseLocalDate, toLocalISODate, todayISO } from '../utils/formatDate';
import { useTheme, cssVar } from '../utils/theme';
import { categoryMeta, getExpenseCategories, getIncomeCategories, CategoryIcon } from '../utils/categories';
import { downloadFile } from '../utils/downloadFile';
import TransactionList from '../components/TransactionList';
import EmptyState from '../components/EmptyState';
import Spinner from '../components/Spinner';
import api, { apiBaseURL } from '../api/api';
import './Reports.css';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function monthStart(offset = 0) {
    const now = new Date();
    return toLocalISODate(new Date(now.getFullYear(), now.getMonth() + offset, 1));
}
function monthEnd(offset = 0) {
    const now = new Date();
    return toLocalISODate(new Date(now.getFullYear(), now.getMonth() + offset + 1, 0));
}

function presetRange(key) {
    const today = todayISO();
    if (key === 'this-month') return [monthStart(0), today];
    if (key === 'last-month') return [monthStart(-1), monthEnd(-1)];
    if (key === 'last-3-months') return [monthStart(-2), today];
    if (key === 'last-7-days') { const d = new Date(); d.setDate(d.getDate() - 6); return [toLocalISODate(d), today]; }
    if (key === 'last-30-days') { const d = new Date(); d.setDate(d.getDate() - 29); return [toLocalISODate(d), today]; }
    if (key === 'last-90-days') { const d = new Date(); d.setDate(d.getDate() - 89); return [toLocalISODate(d), today]; }
    return [monthStart(0), today];
}

const PRESETS = [
    { key: 'this-month', label: 'This Month' },
    { key: 'last-month', label: 'Last Month' },
    { key: 'last-3-months', label: 'Last 3 Months' },
    { key: 'last-7-days', label: 'Last 7 Days' },
    { key: 'last-30-days', label: 'Last 30 Days' },
    { key: 'last-90-days', label: 'Last 90 Days' },
];

/* Client-side export builder (fallback when the server export fails). */
async function buildExportBlob(format, records, startDate, endDate, category, type) {
    const catSlug = category === 'All' ? 'all-categories' : String(category).toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const fileName = `expense-report-${catSlug}-${startDate}-to-${endDate}.${format === 'excel' ? 'xlsx' : 'pdf'}`;
    const sorted = [...records].sort((a, b) => new Date(a.date) - new Date(b.date));

    if (format === 'excel') {
        const { default: ExcelJS } = await import('exceljs');
        const workbook = new ExcelJS.Workbook();
        const ws = workbook.addWorksheet('Transactions');
        ws.addRow(['Expense Tracker report']);
        ws.addRow(['Date range', `${formatDate(startDate)} to ${formatDate(endDate)}`]);
        ws.addRow(['Category', category === 'All' ? 'All categories' : category]);
        ws.addRow(['Type', type === 'all' ? 'Income + expenses' : type]);
        ws.addRow([]);
        ws.addRow(['Date', 'Title', 'Category', 'Type', 'Paid with', 'Amount']);
        ws.addRows(sorted.map((r) => [
            formatDate(r.date), r.description || '', categoryMeta(r.category).label,
            r.type === 'income' ? 'Income' : 'Expense', r.paymentMethod || '', Number(r.amount ?? 0),
        ]));
        const summary = workbook.addWorksheet('Category Summary');
        summary.addRow(['Category', 'Type', 'Transactions', 'Share', 'Amount']);
        categorySummary(sorted).forEach((row) => summary.addRow([
            row.label, row.kind === 'income' ? 'Income' : 'Expense', row.n,
            `${row.pc}%`, row.kind === 'income' ? row.amount : -row.amount,
        ]));
        const buffer = await workbook.xlsx.writeBuffer();
        return { blob: new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), fileName };
    }

    const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('Expense Tracker report', 40, 52);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`, 40, 72);
    doc.text(`Date range: ${formatDate(startDate)} to ${formatDate(endDate)}`, 40, 86);
    doc.text(`Category: ${category === 'All' ? 'All categories' : category}  |  ${type === 'all' ? 'Income + expenses' : type}`, 40, 100);
    const rows = sorted.map((r) => [
        formatDate(r.date), r.description || '', categoryMeta(r.category).label,
        r.type === 'income' ? 'Income' : 'Expense', r.paymentMethod || '',
        `${r.type === 'income' ? '+' : '-'}${formatCurrency(Math.abs(Number(r.amount ?? 0)))}`,
    ]);
    autoTable(doc, {
        head: [['Date', 'Title', 'Category', 'Type', 'Paid with', 'Amount']],
        body: rows, startY: 120,
        styles: { fontSize: 9, cellPadding: 6 },
        headStyles: { fillColor: [79, 70, 229], textColor: [255, 255, 255], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { left: 40, right: 40 },
    });
    const incomeTotal = sorted.filter((r) => r.type === 'income').reduce((s, r) => s + Number(r.amount || 0), 0);
    const expenseTotal = sorted.filter((r) => r.type === 'expense').reduce((s, r) => s + Number(r.amount || 0), 0);
    const endY = doc.lastAutoTable.finalY + 18;
    doc.setFont('helvetica', 'bold');
    doc.text(`Total income: ${formatCurrency(incomeTotal)}    Total expenses: ${formatCurrency(expenseTotal)}    Net saved: ${formatCurrency(incomeTotal - expenseTotal)}`, 40, endY);
    return { blob: doc.output('blob'), fileName };
}

function categorySummary(list) {
    const map = {};
    let incTotal = 0; let expTotal = 0;
    list.forEach((t) => {
        const kind = t.type === 'income' ? 'income' : 'expense';
        if (kind === 'income') incTotal += Number(t.amount || 0); else expTotal += Number(t.amount || 0);
        const meta = categoryMeta(t.category);
        const k = `${meta.key}|${kind}`;
        if (!map[k]) map[k] = { key: meta.key, label: meta.label, color: meta.color, kind, amount: 0, n: 0 };
        map[k].amount += Number(t.amount || 0);
        map[k].n += 1;
    });
    return Object.values(map).map((r) => ({
        ...r, pc: (r.kind === 'income' ? incTotal : expTotal)
            ? Math.round((r.amount / (r.kind === 'income' ? incTotal : expTotal)) * 100) : 0,
    })).sort((a, b) => (a.kind !== b.kind ? (a.kind === 'expense' ? -1 : 1) : b.amount - a.amount));
}

function Reports() {
    const theme = useTheme();
    const [type, setType] = useState('all');
    const [category, setCategory] = useState('All');
    const [preset, setPreset] = useState('this-month');
    const [startDate, setStartDate] = useState(() => presetRange('this-month')[0]);
    const [endDate, setEndDate] = useState(() => presetRange('this-month')[1]);
    const [records, setRecords] = useState([]);
    const [loadedRange, setLoadedRange] = useState('');
    const [loadError, setLoadError] = useState(null);
    const [downloaded, setDownloaded] = useState(null);
    const [downloadError, setDownloadError] = useState('');
    const [downloadingFormat, setDownloadingFormat] = useState(null);

    const rangeValid = startDate && endDate && startDate <= endDate;
    const rangeKey = rangeValid ? `${startDate}|${endDate}` : '';
    const loading = rangeValid && loadedRange !== rangeKey;

    useEffect(() => {
        if (!rangeValid) return;
        let cancelled = false;
        Promise.all([
            api.get('/api/reports/expenses', { params: { startDate, endDate } }),
            api.get('/api/reports/income', { params: { startDate, endDate } }),
        ]).then(([expRes, incRes]) => {
            if (cancelled) return;
            const exps = (Array.isArray(expRes.data) ? expRes.data : []).map((e) => ({ ...e, type: 'expense' }));
            const incs = (Array.isArray(incRes.data) ? incRes.data : []).map((i) => ({ ...i, type: 'income' }));
            setRecords([...exps, ...incs].sort((a, b) => new Date(b.date) - new Date(a.date)));
            setLoadError(null);
        }).catch((err) => {
            console.error('Failed to fetch report data', err);
            if (!cancelled) {
                setRecords([]);
                setLoadError({ rangeKey, message: 'Could not load report data. Please try again.' });
            }
        }).finally(() => { if (!cancelled) setLoadedRange(rangeKey); });
        return () => { cancelled = true; };
    }, [startDate, endDate, rangeValid, rangeKey]);

    const filtered = useMemo(() => !rangeValid ? [] : records.filter((r) => {
        if (type === 'expense' && r.type !== 'expense') return false;
        if (type === 'income' && r.type !== 'income') return false;
        if (category !== 'All' && categoryMeta(r.category).key !== category && r.category !== category) return false;
        return true;
    }), [records, type, category, rangeValid]);

    const incomeTotal = filtered.filter((r) => r.type === 'income').reduce((s, r) => s + Number(r.amount || 0), 0);
    const expenseTotal = filtered.filter((r) => r.type === 'expense').reduce((s, r) => s + Number(r.amount || 0), 0);
    const saved = incomeTotal - expenseTotal;
    const incomeCount = filtered.filter((r) => r.type === 'income').length;
    const expenseCount = filtered.length - incomeCount;
    const summaryRows = useMemo(() => categorySummary(filtered), [filtered]);

    /* Bucketed chart: daily <=14d, weekly <=62d, monthly above */
    const buckets = useMemo(() => {
        if (!rangeValid) return [];
        const days = Math.round((parseLocalDate(endDate) - parseLocalDate(startDate)) / 86400000) + 1;
        const list = filtered.filter((r) => r.type === 'expense');
        const out = []; const map = {};
        if (days <= 14) {
            for (let d = parseLocalDate(startDate); toLocalISODate(d) <= endDate; d.setDate(d.getDate() + 1)) {
                const key = toLocalISODate(d);
                map[key] = { l: formatDateShort(key), v: 0 }; out.push(map[key]);
            }
            list.forEach((t) => { if (map[t.date]) map[t.date].v += Number(t.amount || 0); });
        } else if (days <= 62) {
            const start = parseLocalDate(startDate);
            for (let i = 0; i < Math.ceil(days / 7); i++) {
                const d = new Date(start); d.setDate(d.getDate() + i * 7);
                map[i] = { l: formatDateShort(toLocalISODate(d)), v: 0 }; out.push(map[i]);
            }
            list.forEach((t) => {
                const idx = Math.floor((parseLocalDate(t.date) - start) / 604800000);
                if (map[idx]) map[idx].v += Number(t.amount || 0);
            });
        } else {
            const d = parseLocalDate(startDate); d.setDate(1);
            while (toLocalISODate(d) <= endDate) {
                const key = `${d.getFullYear()}-${d.getMonth()}`;
                map[key] = { l: MONTHS[d.getMonth()], v: 0 }; out.push(map[key]);
                d.setMonth(d.getMonth() + 1);
            }
            list.forEach((t) => {
                const dd = parseLocalDate(t.date);
                const k = `${dd.getFullYear()}-${dd.getMonth()}`;
                if (map[k]) map[k].v += Number(t.amount || 0);
            });
        }
        return out;
    }, [rangeValid, startDate, endDate, filtered]);

    const chartPalette = useMemo(() => ({
        grid: cssVar('--chart-grid') || '#e8ecf4',
        tick: cssVar('--chart-tick') || '#94a3b8',
        tooltipBg: cssVar('--chart-tooltip-bg') || '#0f172a',
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }), [theme]);

    const applyPreset = (key) => {
        const [f, t] = presetRange(key);
        setPreset(key);
        setStartDate(f);
        setEndDate(t);
    };

    const onCategoryChange = (value) => {
        setCategory(value);
        const expKeys = getExpenseCategories().map((c) => c.key);
        const incKeys = getIncomeCategories().map((c) => c.key);
        if (expKeys.includes(value)) setType('expense');
        else if (incKeys.includes(value)) setType('income');
    };

    const triggerDownload = (blob, fileName, format) => {
        const objectUrl = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(objectUrl);
        setDownloaded(format);
        window.setTimeout(() => setDownloaded(null), 2000);
    };

    const handleDownload = async (format, catOverride, typeOverride) => {
        if (downloadingFormat) return;
        const cat = catOverride || category;
        const t = typeOverride || type;
        if (!rangeValid) { setDownloadError('Choose a valid date range first.'); return; }
        const list = filtered.filter((r) => {
            if (catOverride) {
                const meta = categoryMeta(r.category);
                if (meta.key !== cat && r.category !== cat) return false;
                if (typeOverride && r.type !== typeOverride) return false;
            }
            return true;
        });
        if (!list.length) { setDownloadError('No transactions to download for these filters.'); return; }
        setDownloadError('');
        setDownloadingFormat(format);
        const fallbackFilename = `expense-report-${cat === 'All' ? 'all-categories' : String(cat).toLowerCase()}-${startDate}-to-${endDate}.${format === 'excel' ? 'xlsx' : 'pdf'}`;

        /* Server export first (with ?category= when one is picked). The
           server only exports a single type, so combined (all) reports and
           per-category downloads of the other type go straight to the
           client-side builder. */
        const serverType = typeOverride || (t === 'all' ? null : t);
        if (serverType) {
            const params = new URLSearchParams({ startDate, endDate, type: serverType });
            if (cat !== 'All') params.set('category', cat);
            try {
                await downloadFile(`${apiBaseURL}/api/reports/export/${format}?${params.toString()}`, fallbackFilename);
                setDownloaded(format);
                window.setTimeout(() => setDownloaded(null), 2000);
                setDownloadingFormat(null);
                return;
            } catch { /* fall through to the client-side export */ }
        }
        try {
            const { blob, fileName } = await buildExportBlob(format, list, startDate, endDate, cat, t);
            triggerDownload(blob, fileName, format);
        } catch (fallbackError) {
            console.error('Export fallback failed:', fallbackError);
            setDownloadError('Failed to download file. Please try again.');
        } finally {
            setDownloadingFormat(null);
        }
    };

    const chartMax = Math.max(...buckets.map((b) => b.v), 1);

    return (
        <div className="reports-page">
            <div className="page-header">
                <div>
                    <h1 className="page-heading">Reports</h1>
                    <p className="page-subheading">Pick a date range and category, then download</p>
                </div>
            </div>

            <div className="surface-card filter-card">
                <p className="filter-lab">Date range</p>
                <div className="chip-row" role="group" aria-label="Report date presets">
                    {PRESETS.map((p) => (
                        <button key={p.key} data-rep-preset={p.key} aria-pressed={preset === p.key} onClick={() => applyPreset(p.key)}>
                            {p.label}
                        </button>
                    ))}
                </div>
                <div className="date-row" style={{ marginTop: 14 }}>
                    <div className="date-field"><label htmlFor="repFrom">From</label><input id="repFrom" type="date" aria-label="Report from date" value={startDate} onChange={(e) => { setPreset('__custom__'); setStartDate(e.target.value); }} /></div>
                    <span className="to" aria-hidden="true">→</span>
                    <div className="date-field"><label htmlFor="repTo">To</label><input id="repTo" type="date" aria-label="Report to date" value={endDate} onChange={(e) => { setPreset('__custom__'); setEndDate(e.target.value); }} /></div>
                </div>
                <div className="rep-controls" style={{ marginTop: 14 }}>
                    <div className="date-field"><label htmlFor="repCat">Category</label>
                        <select id="repCat" value={category} onChange={(e) => onCategoryChange(e.target.value)}>
                            <option value="All">All categories</option>
                            <optgroup label="Expense categories">
                                {getExpenseCategories().map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                            </optgroup>
                            <optgroup label="Income categories">
                                {getIncomeCategories().map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                            </optgroup>
                        </select>
                    </div>
                    <div className="date-field"><label htmlFor="repType">Type</label>
                        <select id="repType" value={type} onChange={(e) => setType(e.target.value)}>
                            <option value="all">Income + expenses</option>
                            <option value="expense">Expenses only</option>
                            <option value="income">Income only</option>
                        </select>
                    </div>
                </div>
                <div className="filter-err" role="alert">
                    {!rangeValid ? 'Choose a valid date range — From must be on or before To.' : downloadError}
                </div>
                <div className="dl-row">
                    <button className="dl-big pdf" onClick={() => handleDownload('pdf')} disabled={downloadingFormat !== null || filtered.length === 0}>
                        {downloadingFormat === 'pdf' ? <Loader2 size={18} className="spin" /> : downloaded === 'pdf' ? <Check size={18} /> : <FileText size={18} />}
                        Download PDF
                    </button>
                    <button className="dl-big xls" onClick={() => handleDownload('excel')} disabled={downloadingFormat !== null || filtered.length === 0}>
                        {downloadingFormat === 'excel' ? <Loader2 size={18} className="spin" /> : downloaded === 'excel' ? <Check size={18} /> : <Download size={18} />}
                        Download Excel <small>.xlsx</small>
                    </button>
                </div>
                <p className="rep-summary">
                    {rangeValid ? `${formatDateShort(startDate)} – ${formatDate(endDate)} · ${category === 'All' ? 'All categories' : categoryMeta(category).label} · ${type === 'all' ? 'income + expenses' : `${type} only`} · ${filtered.length} ${filtered.length === 1 ? 'transaction' : 'transactions'} in the download` : ''}
                </p>
            </div>

            {rangeValid && loadError?.rangeKey === rangeKey && <div className="alert alert-error" role="alert">{loadError.message}</div>}

            {loading && rangeValid ? (
                <div className="page-loading"><Spinner label="Loading report..." /></div>
            ) : (
                <>
                    <div className="dashboard-cards">
                        <div className="surface-card stat-card">
                            <div className="k"><span className="chip g"><TrendingUp size={16} /></span>Income</div>
                            <div className="v">{formatCurrency(incomeTotal)}</div>
                            <div className="d mut">{incomeCount} {incomeCount === 1 ? 'transaction' : 'transactions'}</div>
                        </div>
                        <div className="surface-card stat-card">
                            <div className="k"><span className="chip r"><TrendingDown size={16} /></span>Expenses</div>
                            <div className="v">{formatCurrency(expenseTotal)}</div>
                            <div className="d mut">{expenseCount} {expenseCount === 1 ? 'transaction' : 'transactions'}</div>
                        </div>
                        <div className="surface-card stat-card">
                            <div className="k"><span className="chip i"><Target size={16} /></span>Saved</div>
                            <div className="v">{formatCurrency(saved)}</div>
                            <div className="d up">{incomeTotal > 0 ? `${Math.round((saved / incomeTotal) * 100)}% savings rate` : type === 'expense' ? 'expenses only' : 'no income in range'}</div>
                        </div>
                    </div>

                    <div className="surface-card chart-card">
                        <div className="card-head"><div><h3>Expenses in range</h3><div className="sub">{rangeValid ? `${formatDateShort(startDate)} – ${formatDate(endDate)} · ${category === 'All' ? 'all categories' : categoryMeta(category).label}` : ''}</div></div></div>
                        {buckets.length === 0 || buckets.every((b) => b.v === 0) ? (
                            <div className="empty">No expenses in this range.</div>
                        ) : (
                            <div className="chart-container">
                                <Bar
                                    data={{
                                        labels: buckets.map((b) => b.l),
                                        datasets: [{
                                            data: buckets.map((b) => b.v),
                                            backgroundColor: buckets.map((b) => (b.v === chartMax && b.v > 0 ? '#4f46e5' : '#eeecff')),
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

                    <div className="surface-card">
                        <div className="card-head"><div><h3>By category · {rangeValid ? `${formatDateShort(startDate)} – ${formatDate(endDate)}` : ''}</h3><div className="sub">Use the icons to download one category only, for the same date range</div></div></div>
                        {summaryRows.length === 0 ? (
                            <div className="empty">No transactions in this range.</div>
                        ) : (
                            <div className="table-responsive">
                                <table className="rep-table">
                                    <thead><tr><th>Category</th><th className="r hide-m">Share</th><th className="r">Amount</th><th className="r">Download</th></tr></thead>
                                    <tbody>
                                        {summaryRows.map((row) => (
                                            <tr key={`${row.key}-${row.kind}`}>
                                                <td>
                                                    <span className="cat-cell">
                                                        <span className="tic" style={{ background: categoryMeta(row.key).soft, color: row.color }}>
                                                            <CategoryIcon icon={categoryMeta(row.key).icon} size={16} />
                                                        </span>
                                                        <span>{row.label}
                                                            <span className={`badge ${row.kind === 'income' ? 'in' : 'out'}`}>{row.kind === 'income' ? 'In' : 'Out'}</span><br />
                                                            <span className="mut" style={{ fontSize: 12 }}>{row.n} {row.n === 1 ? 'transaction' : 'transactions'}</span>
                                                        </span>
                                                    </span>
                                                </td>
                                                <td className="r mut hide-m">{row.pc}%</td>
                                                <td className="r">{row.kind === 'income' ? '+' : '−'}{formatCurrency(row.amount)}</td>
                                                <td className="r">
                                                    <span className="row-dl">
                                                        <button onClick={() => handleDownload('pdf', row.key, row.kind)} aria-label={`Download ${row.label} PDF`} title={`PDF — ${row.label} only`}><FileText size={16} /></button>
                                                        <button onClick={() => handleDownload('excel', row.key, row.kind)} aria-label={`Download ${row.label} Excel`} title={`Excel — ${row.label} only`}><Download size={16} /></button>
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    <div className="surface-card">
                        <div className="card-head"><div><h3>Transactions in this report</h3><div className="sub">{filtered.length ? 'Exactly what the PDF / Excel will contain' : 'Widen the date range or change the category'}</div></div></div>
                        {filtered.length === 0 ? (
                            <EmptyState
                                icon={<FileSearch size={28} />}
                                title="No records found"
                                description="No transactions found for the selected date range. Try widening the range."
                            />
                        ) : (
                            <>
                                <TransactionList transactions={filtered.slice(0, 10)} />
                                {filtered.length > 10 && <div className="more-note">+ {filtered.length - 10} more in the download</div>}
                            </>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}

export default Reports;
