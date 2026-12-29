import { useState } from 'react';
import {
    Settings as SettingsIcon, Palette, LayoutDashboard, Bell, CheckCircle2,
    Moon, Sun, Smartphone, Globe, FileText,
} from 'lucide-react';
import { setTheme, getThemePreference } from '../utils/theme';
import { getCurrency, setCurrency, SUPPORTED_CURRENCIES, currencySymbol } from '../utils/formatDate';
import { useAuth } from '../context/auth';
import { saveUserSettings } from '../offline/transactionStore';
import SyncStatusCard from '../components/SyncStatusCard';
import './Settings.css';

const PREFS = {
    compactMode: 'expense-tracker-compact-mode',
    emailAlerts: 'expense-tracker-email-alerts',
    defaultReport: 'expense-tracker-default-report',
    budgetAlerts: 'expense-tracker-budget-alerts',
    weeklySummary: 'expense-tracker-weekly-summary',
};

function readPref(key, fallback) {
    try {
        const v = localStorage.getItem(key);
        return v === null ? fallback : v;
    } catch { return fallback; }
}
function readBoolPref(key, fallback) {
    const v = readPref(key, null);
    return v === null ? fallback : v === 'true';
}
function writePref(key, value) {
    try { localStorage.setItem(key, String(value)); } catch { /* ignore */ }
}

function loadSettings() {
    return {
        currency: getCurrency(),
        theme: getThemePreference(),
        compactMode: readBoolPref(PREFS.compactMode, false),
        emailAlerts: readBoolPref(PREFS.emailAlerts, true),
        defaultReport: readPref(PREFS.defaultReport, 'expense'),
        budgetAlerts: readBoolPref(PREFS.budgetAlerts, true),
        weeklySummary: readBoolPref(PREFS.weeklySummary, true),
    };
}

function applySettings(settings) {
    setTheme(settings.theme);
    setCurrency(settings.currency);
    document.documentElement.dataset.compact = settings.compactMode ? 'true' : 'false';
    writePref(PREFS.compactMode, settings.compactMode);
    writePref(PREFS.emailAlerts, settings.emailAlerts);
    writePref(PREFS.defaultReport, settings.defaultReport);
    writePref(PREFS.budgetAlerts, settings.budgetAlerts);
    writePref(PREFS.weeklySummary, settings.weeklySummary);
}

function Settings() {
    const { user } = useAuth();
    const [settings, setSettings] = useState(loadSettings);
    const [saved, setSaved] = useState(false);
    const [saveError, setSaveError] = useState('');

    const update = (patch) => {
        setSettings((prev) => {
            const next = { ...prev, ...patch };
            /* Apply theme / currency / compact mode immediately. */
            applySettings(next);
            return next;
        });
    };

    const handleSave = async (event) => {
        event.preventDefault();
        applySettings(settings);
        setSaveError('');
        try {
            await saveUserSettings(user.userId, settings);
            setSaved(true);
            window.setTimeout(() => setSaved(false), 2200);
        } catch (error) {
            console.error('Failed to store settings on this device', error);
            setSaveError('Settings could not be stored on this device.');
        }
    };

    return (
        <div className="settings-page">
            <div className="page-header">
                <div>
                    <h1 className="page-heading">Settings</h1>
                    <p className="page-subheading">Customize your experience</p>
                </div>
            </div>

            <SyncStatusCard />

            <form className="settings-card" onSubmit={handleSave}>
                <div className="settings-section">
                    <div className="settings-section-title">
                        <span className="settings-section-icon"><Palette size={17} /></span>
                        Preferences
                    </div>
                    <div className="settings-grid">
                        <div className="form-group">
                            <label htmlFor="settings-currency">Currency</label>
                            <select
                                id="settings-currency"
                                name="currency"
                                value={settings.currency}
                                onChange={(e) => update({ currency: e.target.value })}
                            >
                                {SUPPORTED_CURRENCIES.map((c) => (
                                    <option key={c} value={c}>{c} ({currencySymbol(c)})</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-group">
                            <label id="settings-theme-label">Theme</label>
                            <div className="theme-seg" role="group" aria-labelledby="settings-theme-label">
                                <button
                                    type="button"
                                    aria-pressed={settings.theme === 'light'}
                                    onClick={() => update({ theme: 'light' })}
                                >
                                    <Sun size={16} /> Light
                                </button>
                                <button
                                    type="button"
                                    aria-pressed={settings.theme === 'dark'}
                                    onClick={() => update({ theme: 'dark' })}
                                >
                                    <Moon size={16} /> Dark
                                </button>
                                <button
                                    type="button"
                                    aria-pressed={settings.theme === 'system'}
                                    onClick={() => update({ theme: 'system' })}
                                >
                                    <Smartphone size={16} /> System
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="settings-section">
                    <div className="settings-section-title">
                        <span className="settings-section-icon"><LayoutDashboard size={17} /></span>
                        Dashboard
                    </div>

                    <label className="toggle-row">
                        <div className="toggle-text">
                            <strong>Compact mode</strong>
                            <small>Use denser cards and tighter spacing.</small>
                        </div>
                        <span className="switch">
                            <input
                                type="checkbox"
                                checked={settings.compactMode}
                                onChange={(e) => update({ compactMode: e.target.checked })}
                                aria-label="Compact mode"
                            />
                            <span className="switch-track" aria-hidden="true">
                                <span className="switch-thumb" />
                            </span>
                        </span>
                    </label>

                    <label className="toggle-row">
                        <div className="toggle-text">
                            <strong>
                                <Bell size={15} className="inline-icon" />
                                Enable email alerts
                            </strong>
                            <small>Get notifications for budget thresholds.</small>
                        </div>
                        <span className="switch">
                            <input
                                type="checkbox"
                                checked={settings.emailAlerts}
                                onChange={(e) => update({ emailAlerts: e.target.checked })}
                                aria-label="Enable email alerts"
                            />
                            <span className="switch-track" aria-hidden="true">
                                <span className="switch-thumb" />
                            </span>
                        </span>
                    </label>

                    <label className="toggle-row">
                        <div className="toggle-text">
                            <strong>Budget alerts</strong>
                            <small>Warn me at 80% of budget.</small>
                        </div>
                        <span className="switch">
                            <input
                                type="checkbox"
                                checked={settings.budgetAlerts}
                                onChange={(e) => update({ budgetAlerts: e.target.checked })}
                                aria-label="Budget alerts"
                            />
                            <span className="switch-track" aria-hidden="true">
                                <span className="switch-thumb" />
                            </span>
                        </span>
                    </label>

                    <label className="toggle-row">
                        <div className="toggle-text">
                            <strong>
                                <FileText size={15} className="inline-icon" />
                                Weekly summary
                            </strong>
                            <small>Every Monday morning.</small>
                        </div>
                        <span className="switch">
                            <input
                                type="checkbox"
                                checked={settings.weeklySummary}
                                onChange={(e) => update({ weeklySummary: e.target.checked })}
                                aria-label="Weekly summary"
                            />
                            <span className="switch-track" aria-hidden="true">
                                <span className="switch-thumb" />
                            </span>
                        </span>
                    </label>

                    <div className="form-group settings-default-report">
                        <label htmlFor="settings-default-report">Default report type</label>
                        <select
                            id="settings-default-report"
                            value={settings.defaultReport}
                            onChange={(e) => update({ defaultReport: e.target.value })}
                        >
                            <option value="expense">Expense report</option>
                            <option value="income">Income report</option>
                            <option value="all">Income + expenses</option>
                        </select>
                    </div>
                </div>

                <div className="settings-actions">
                    <button type="submit" className="btn btn-primary">
                        <SettingsIcon size={16} /> Save changes
                    </button>
                    {saved && (
                        <span className="settings-success" role="status">
                            <CheckCircle2 size={16} /> Settings saved
                        </span>
                    )}
                    {saveError && <span className="settings-error" role="alert">{saveError}</span>}
                </div>
            </form>

            <p className="settings-note">
                <Globe size={14} /> Theme, currency and compact mode apply immediately and are saved on this device.
            </p>
        </div>
    );
}

export default Settings;
