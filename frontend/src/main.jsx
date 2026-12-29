import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { setTheme, getThemePreference, watchSystemTheme } from './utils/theme';
import './index.css';
import './pwa';

/* Apply the saved theme before first paint so dark mode doesn't flash. */
setTheme(getThemePreference());
watchSystemTheme();

/* Apply saved compact-mode preference. */
try {
    if (localStorage.getItem('expense-tracker-compact-mode') === 'true') {
        document.documentElement.dataset.compact = 'true';
    }
} catch { /* ignore */ }

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <BrowserRouter>
            <AuthProvider>
                <App />
            </AuthProvider>
        </BrowserRouter>
    </React.StrictMode>
);
