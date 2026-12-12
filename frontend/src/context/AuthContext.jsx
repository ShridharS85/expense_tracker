import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/api';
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

const AuthContext = createContext(null);
const CATEGORY_SYNC_ERROR = 'Saved categories could not be loaded. Check your connection and try again.';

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
    replaceCustomCategoriesForUser(userId, response.data);
    if (legacyCategories.length) clearLegacyCustomCategories();
}

export function AuthProvider({ children }) {
    const [initialAuth] = useState(() => {
        const token = localStorage.getItem('token');
        return { token, decoded: token ? parseJwt(token) : null };
    });
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(Boolean(initialAuth.token && initialAuth.decoded));
    const [categorySyncError, setCategorySyncError] = useState('');

    useEffect(() => {
        let isMounted = true;
        const { token, decoded } = initialAuth;
        if (!token) return () => { isMounted = false; };
        if (!decoded) {
            localStorage.removeItem('token');
            clearActiveCategoryUser();
            return () => { isMounted = false; };
        }

        const nextUser = {
            email: decoded.sub,
            name: decoded.name,
            role: decoded.role,
            userId: decoded.userId
        };
        syncCustomCategoriesForUser(nextUser.userId)
            .catch((error) => {
                console.error('Failed to sync custom categories', error);
                if (isMounted) setCategorySyncError(CATEGORY_SYNC_ERROR);
            })
            .finally(() => {
                if (isMounted) {
                    setUser(nextUser);
                    setLoading(false);
                }
            });

        return () => { isMounted = false; };
    }, [initialAuth]);

    const login = useCallback(async (data) => {
        localStorage.setItem('token', data.token);
        const nextUser = {
            email: data.email,
            name: data.name,
            role: data.role,
            userId: data.userId
        };
        try {
            await syncCustomCategoriesForUser(nextUser.userId);
            setCategorySyncError('');
        } catch (error) {
            console.error('Failed to sync custom categories', error);
            setCategorySyncError(CATEGORY_SYNC_ERROR);
        }
        setUser(nextUser);
    }, []);

    const logout = useCallback(() => {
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

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
