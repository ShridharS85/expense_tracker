import { useState, useEffect, useCallback } from 'react';
import api from '../api/api';
import { AuthContext } from './auth';
import { getPendingChanges, mirrorUserData } from '../offline/transactionStore';
import {
    clearActiveCategoryUser,
    clearLegacyCustomCategories,
    getCustomCategories,
    getLegacyCustomCategories,
    replaceCustomCategoriesForUser,
    setActiveCategoryUser,
} from '../utils/categories';
import Spinner from '../components/Spinner';
import './AuthContext.css';

const CATEGORY_SYNC_ERROR = 'Saved categories could not be loaded. Check your connection and try again.';
const LOCAL_SETTINGS_KEYS = [
    'expense-tracker-currency',
    'expense-tracker-theme',
    'expense-tracker-compact-mode',
    'expense-tracker-email-alerts',
    'expense-tracker-default-report',
    'expense-tracker-budget-alerts',
    'expense-tracker-weekly-summary',
];

function parseJwt(token) {
    try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(
            atob(base64)
                .split('')
                .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                .join('')
        );
        return JSON.parse(jsonPayload);
    } catch {
        return null;
    }
}

async function syncCustomCategoriesForUser(userId) {
    setActiveCategoryUser(userId);
    const legacyCategories = getLegacyCustomCategories();
    if (legacyCategories.length) {
        const mergedCategories = [...getCustomCategories()];
        legacyCategories.forEach((category) => {
            if (!mergedCategories.some((item) => item.name.toLowerCase() === category.name.toLowerCase())) {
                mergedCategories.push(category);
            }
        });
        replaceCustomCategoriesForUser(userId, mergedCategories);
        for (const category of legacyCategories) {
            await api.post('/api/custom-categories', category);
        }
    }

    const response = await api.get('/api/custom-categories');
    if (!Array.isArray(response.data)) {
        throw new Error('The saved categories response was invalid.');
    }
    const categoriesByClientId = new Map(
        response.data.map((category) => [String(category.clientId || category.id), category])
    );
    const pendingCategories = await getPendingChanges(userId);
    pendingCategories.filter((item) => item.type === 'category' && item.record).forEach((item) => {
        const key = String(item.clientId);
        if (item.record.deleted) categoriesByClientId.delete(key);
        else categoriesByClientId.set(key, item.record);
    });
    replaceCustomCategoriesForUser(userId, [...categoriesByClientId.values()]);
    if (legacyCategories.length) clearLegacyCustomCategories();
}

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [categorySyncError, setCategorySyncError] = useState('');

    useEffect(() => {
        let isMounted = true;
        const initialize = async () => {
            if (localStorage.getItem('expense-tracker-logged-out') === 'true') {
                if (navigator.onLine) {
                    try {
                        await api.post('/api/auth/logout');
                        localStorage.removeItem('expense-tracker-logged-out');
                    } catch (error) {
                        console.error('Could not revoke the signed-out session', error);
                    }
                }
                if (isMounted) setLoading(false);
                return;
            }
            let token = localStorage.getItem('token');
            let decoded = token ? parseJwt(token) : null;

            if (!token && localStorage.getItem('expense-tracker-logged-out') !== 'true') {
                try {
                    const response = await api.post('/api/auth/refresh');
                    token = response.data.token;
                    decoded = parseJwt(token);
                    localStorage.setItem('token', token);
                } catch {
                    if (isMounted) setLoading(false);
                }
            }

            if (!token || !decoded) {
                if (token) localStorage.removeItem('token');
                clearActiveCategoryUser();
                if (isMounted) setLoading(false);
                return;
            }

            const nextUser = {
                email: decoded.sub,
                name: decoded.name,
                role: decoded.role,
                userId: decoded.userId,
            };
            try {
                await syncCustomCategoriesForUser(nextUser.userId);
                const preferences = Object.fromEntries(
                    LOCAL_SETTINGS_KEYS.map((key) => [key, localStorage.getItem(key)])
                );
                await mirrorUserData(nextUser.userId, getCustomCategories(), preferences);
                if (isMounted) setCategorySyncError('');
            } catch (error) {
                console.error('Failed to sync cached user data', error);
                if (isMounted) setCategorySyncError(CATEGORY_SYNC_ERROR);
            } finally {
                if (isMounted) {
                    setUser(nextUser);
                    setLoading(false);
                }
            }
        };
        initialize();

        return () => { isMounted = false; };
    }, []);

    const login = useCallback(async (data) => {
        localStorage.removeItem('expense-tracker-logged-out');
        localStorage.setItem('token', data.token);
        const nextUser = {
            email: data.email,
            name: data.name,
            role: data.role,
            userId: data.userId
        };
        try {
            await syncCustomCategoriesForUser(nextUser.userId);
            const preferences = Object.fromEntries(
                LOCAL_SETTINGS_KEYS.map((key) => [key, localStorage.getItem(key)])
            );
            await mirrorUserData(nextUser.userId, getCustomCategories(), preferences);
            setCategorySyncError('');
        } catch (error) {
            console.error('Failed to sync custom categories', error);
            setCategorySyncError(CATEGORY_SYNC_ERROR);
        }
        setUser(nextUser);
    }, []);

    const logout = useCallback(async () => {
        try {
            await api.post('/api/auth/logout');
            localStorage.removeItem('expense-tracker-logged-out');
        } catch (error) {
            console.error('Could not revoke the server session', error);
            localStorage.setItem('expense-tracker-logged-out', 'true');
        }
        localStorage.removeItem('token');
        clearActiveCategoryUser();
        setCategorySyncError('');
        setUser(null);
    }, []);

    if (loading) {
        return (
            <div className="auth-loading">
                <Spinner label="Loading..." />
            </div>
        );
    }

    return (
        <AuthContext.Provider value={{ user, login, logout, categorySyncError }}>
            {children}
        </AuthContext.Provider>
    );
}
