import { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
    User, Mail, Calendar, Lock, Shield, Check, X, KeyRound,
    Bell, FileText, Globe, Sun, Moon, Smartphone, LogOut, CreditCard,
    Banknote, Wallet, AlertCircle, CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/auth';
import { setTheme, getThemePreference, resolveTheme } from '../utils/theme';
import { getCurrency, setCurrency, formatCurrency, SUPPORTED_CURRENCIES, currencySymbol } from '../utils/formatDate';
import { PAYMENT_METHODS } from '../utils/categories';
import api from '../api/api';
import { useLocalTransactions } from '../offline/useLocalTransactions';
import { useSyncStatus } from '../offline/syncStatusContext';
import SyncStatusCard from '../components/SyncStatusCard';
import Spinner from '../components/Spinner';
import './Profile.css';

const METHOD_META = {
    'Bank account': { icon: <CreditCard size={20} />, soft: 'var(--brand-50)', color: 'var(--brand-600)', sub: 'Bank' },
    'Cash wallet': { icon: <Banknote size={20} />, soft: 'var(--income-bg)', color: 'var(--income)', sub: 'In hand' },
    'Credit card': { icon: <Wallet size={20} />, soft: 'var(--expense-bg)', color: 'var(--expense)', sub: 'Card' },
    'UPI': { icon: <Smartphone size={20} />, soft: 'var(--brand-50)', color: 'var(--brand-600)', sub: 'UPI' },
};

function getPref(key, fallback) {
    try {
        const v = localStorage.getItem(key);
        return v === null ? fallback : v === 'true';
    } catch { return fallback; }
}

function setPref(key, value) {
    try { localStorage.setItem(key, String(value)); } catch { /* ignore */ }
}

function Profile() {
    const { user, logout } = useAuth();
    const sync = useSyncStatus();
    const navigate = useNavigate();
    const { transactions: expenses, error: expenseError } = useLocalTransactions(user.userId, 'expense');
    const { transactions: incomes, error: incomeError } = useLocalTransactions(user.userId, 'income');
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const walletLoadError = expenseError || incomeError;

    const [editingName, setEditingName] = useState(false);
    const [name, setName] = useState('');

    const [showPasswordForm, setShowPasswordForm] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const [themeChoice, setThemeChoice] = useState(getThemePreference());
    const [currency, setCurrencyState] = useState(getCurrency());
    const [budgetAlerts, setBudgetAlerts] = useState(() => getPref('expense-tracker-budget-alerts', true));
    const [weeklySummary, setWeeklySummary] = useState(() => getPref('expense-tracker-weekly-summary', true));

    useEffect(() => { fetchProfile(); }, []);

    const { wallets, walletTotal } = useMemo(() => {
        const net = {};
        expenses.forEach((expense) => {
            const method = expense.paymentMethod || 'Bank account';
            net[method] = (net[method] || 0) - Number(expense.amount || 0);
        });
        incomes.forEach((income) => {
            const method = income.paymentMethod || 'Bank account';
            net[method] = (net[method] || 0) + Number(income.amount || 0);
        });
        const rows = PAYMENT_METHODS
            .filter((method) => net[method] !== undefined)
            .map((method) => ({ method, total: net[method] }));
        return { wallets: rows, walletTotal: rows.reduce((sum, row) => sum + row.total, 0) };
    }, [expenses, incomes]);

    async function fetchProfile() {
        try {
            const res = await api.get('/api/user/profile');
            setProfile(res.data);
            setName(res.data.name);
        } catch {
            setError('Failed to load profile');
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateName = async () => {
        if (!name.trim()) return;
        setError('');
        setSuccess('');
        try {
            await api.put('/api/user/profile', { name });
            setSuccess('Name updated successfully');
            setEditingName(false);
            fetchProfile();
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to update name');
        }
    };

    const handleChangePassword = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        try {
            await api.put('/api/user/password', { currentPassword, newPassword });
            setSuccess('Password changed successfully');
            setCurrentPassword('');
            setNewPassword('');
            setShowPasswordForm(false);
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to change password');
        }
    };

    const handleTheme = (choice) => {
        setThemeChoice(choice);
        setTheme(choice);
    };

    const handleCurrency = (code) => {
        setCurrency(code);
        setCurrencyState(code);
    };

    const handleSignOut = async () => {
        if (sync.pending > 0 && !window.confirm(
            `You have ${sync.pending} change${sync.pending === 1 ? '' : 's'} waiting to sync. They will remain on this device if you log out. Continue?`
        )) return;
        await logout();
        navigate('/login');
    };

    if (loading) {
        return (
            <div className="profile-page">
                <h1 className="page-heading">Account</h1>
                <div className="page-loading"><Spinner label="Loading profile..." /></div>
            </div>
        );
    }

    const initials = profile?.name
        ? profile.name.split(' ').map((part) => part.charAt(0)).slice(0, 2).join('').toUpperCase()
        : '?';
    const themeSub = themeChoice === 'system'
        ? `Following your device setting (${resolveTheme('system')} right now)`
        : themeChoice === 'dark' ? 'Dark mode is on' : 'Light mode is on';

    return (
        <div className="profile-page">
            <div className="page-header">
                <div>
                    <h1 className="page-heading">Account</h1>
                    <p className="page-subheading">Profile, wallets and preferences</p>
                </div>
            </div>

            {error && <div className="alert alert-error" role="alert"><AlertCircle size={18} /><span>{error}</span></div>}
            {success && <div className="alert alert-success" role="status"><CheckCircle2 size={18} /><span>{success}</span></div>}

            <SyncStatusCard />

            <div className="surface-card profile">
                <span className="avatar">{initials}</span>
                <div>
                    <div className="n">{profile?.name}</div>
                    <div className="e">{profile?.email}</div>
                </div>
                <button className="link" onClick={() => setEditingName(true)} style={{ marginLeft: 'auto', color: 'var(--brand-600)', fontWeight: 800, fontSize: 13.5, padding: '8px 4px' }}>
                    Edit
                </button>
            </div>

            {editingName && (
                <div className="surface-card edit-name-card">
                    <div className="edit-form-inline">
                        <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="edit-input" placeholder="Your name" autoFocus />
                        <button onClick={handleUpdateName} className="btn-icon btn-save" aria-label="Save name" title="Save"><Check size={18} /></button>
                        <button onClick={() => { setEditingName(false); setName(profile?.name); }} className="btn-icon btn-cancel" aria-label="Cancel editing" title="Cancel"><X size={18} /></button>
                    </div>
                </div>
            )}

            <div className="surface-card">
                <div className="card-head"><div><h3>Appearance</h3><div className="sub">{themeSub}</div></div></div>
                <div className="theme-seg" role="group" aria-label="Appearance">
                    <button data-theme-choice="light" aria-pressed={themeChoice === 'light'} onClick={() => handleTheme('light')}><Sun size={16} /> Light</button>
                    <button data-theme-choice="dark" aria-pressed={themeChoice === 'dark'} onClick={() => handleTheme('dark')}><Moon size={16} /> Dark</button>
                    <button data-theme-choice="system" aria-pressed={themeChoice === 'system'} onClick={() => handleTheme('system')}><Smartphone size={16} /> System</button>
                </div>
            </div>

            <div className="profile-grid-2">
                <div className="surface-card">
                    <div className="card-head"><div><h3>My wallets</h3><div className="sub">{walletLoadError ? 'Wallet balances unavailable' : wallets.length ? `Total ${formatCurrency(walletTotal)} across ${wallets.length} ${wallets.length === 1 ? 'wallet' : 'wallets'}` : 'No transactions yet'}</div></div></div>
                    {walletLoadError ? (
                        <div className="alert alert-error" role="alert">{walletLoadError}</div>
                    ) : wallets.length === 0 ? (
                        <div className="empty">No wallet activity yet — add a transaction to see balances per payment method.</div>
                    ) : wallets.map((w) => {
                        const meta = METHOD_META[w.method] || METHOD_META['Bank account'];
                        return (
                            <div className="wallet" key={w.method}>
                                <span className="tic" style={{ background: meta.soft, color: meta.color }}>{meta.icon}</span>
                                <div><div className="a">{w.method}</div><div className="b">{meta.sub}</div></div>
                                <span className="v">{formatCurrency(w.total)}</span>
                            </div>
                        );
                    })}
                </div>

                <div className="surface-card">
                    <div className="card-head"><div><h3>Preferences</h3><div className="sub">Alerts and display</div></div></div>
                    <div className="set-row">
                        <span className="tic"><Bell size={18} /></span>
                        <div><div className="a">Budget alerts</div><div className="b">Warn me at 80% of budget</div></div>
                        <button className="switch-btn" role="switch" aria-checked={budgetAlerts} aria-label="Budget alerts" onClick={() => { const v = !budgetAlerts; setBudgetAlerts(v); setPref('expense-tracker-budget-alerts', v); }} />
                    </div>
                    <div className="set-row">
                        <span className="tic"><FileText size={18} /></span>
                        <div><div className="a">Weekly summary</div><div className="b">Every Monday morning</div></div>
                        <button className="switch-btn" role="switch" aria-checked={weeklySummary} aria-label="Weekly summary" onClick={() => { const v = !weeklySummary; setWeeklySummary(v); setPref('expense-tracker-weekly-summary', v); }} />
                    </div>
                    <div className="set-row">
                        <span className="tic"><Globe size={18} /></span>
                        <div><div className="a">Currency</div><div className="b">Used across the app</div></div>
                        <span className="val">
                            <select value={currency} onChange={(e) => handleCurrency(e.target.value)} aria-label="Currency" className="currency-select">
                                {SUPPORTED_CURRENCIES.map((c) => <option key={c} value={c}>{c} {currencySymbol(c)}</option>)}
                            </select>
                        </span>
                    </div>
                    <Link to="/settings" className="set-row set-row-link">
                        <span className="tic"><Shield size={18} /></span>
                        <div><div className="a">Privacy</div><div className="b">PIN lock and data export</div></div>
                        <span className="val">›</span>
                    </Link>
                </div>
            </div>

            <div className="surface-card profile-details-card">
                <div className="section-title"><span className="section-title-icon"><User size={18} /></span>Update Profile</div>
                <div className="profile-details">
                    <div className="detail-item">
                        <span className="detail-icon"><Mail size={18} /></span>
                        <div className="detail-text"><div className="detail-label">Email</div><div className="detail-value">{profile?.email}</div></div>
                    </div>
                    <div className="detail-item">
                        <span className="detail-icon"><Shield size={18} /></span>
                        <div className="detail-text"><div className="detail-label">Provider</div><div className="detail-value detail-value-caps">{profile?.provider}</div></div>
                    </div>
                    <div className="detail-item">
                        <span className="detail-icon"><Calendar size={18} /></span>
                        <div className="detail-text"><div className="detail-label">Joined</div><div className="detail-value">{profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric' }) : '—'}</div></div>
                    </div>
                    <div className="detail-item">
                        <span className="detail-icon"><User size={18} /></span>
                        <div className="detail-text"><div className="detail-label">Role</div><div className="detail-value"><span className={`role-badge role-${profile?.role?.toLowerCase()}`}>{profile?.role}</span></div></div>
                    </div>
                </div>

                <div className="action-section">
                    <div className="action-header">
                        <h3 className="action-section-title"><Lock size={16} /> Password</h3>
                        {profile?.canChangePassword && (
                            <button className="btn-toggle" onClick={() => setShowPasswordForm(!showPasswordForm)}>
                                {showPasswordForm ? 'Cancel' : 'Change Password'}
                            </button>
                        )}
                    </div>
                    {profile?.canChangePassword ? (
                        showPasswordForm && (
                            <form onSubmit={handleChangePassword} className="password-form">
                                <div className="form-group">
                                    <label htmlFor="current-password">Current Password</label>
                                    <input id="current-password" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" required />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="new-password">New Password</label>
                                    <input id="new-password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={6} autoComplete="new-password" placeholder="Min 6 characters" required />
                                </div>
                                <div className="form-actions">
                                    <button type="submit" className="btn btn-primary"><KeyRound size={16} /> Update Password</button>
                                </div>
                            </form>
                        )
                    ) : (
                        <p className="password-note">Google users cannot change their password here. Manage it through your Google account instead.</p>
                    )}
                </div>
            </div>

            <button className="logout" onClick={handleSignOut}><LogOut size={18} /> Sign out</button>
        </div>
    );
}

export default Profile;
