import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../api/api';
import { applyServerSnapshot, getPendingChanges, getPendingCount } from './transactionStore';
import { SyncStatusContext } from './syncStatusContext';

const RETRY_DELAYS = [1000, 4000, 10000, 20000, 30000, 30000];

function wait(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function toSyncChange(item) {
    const record = item.record;
    if (item.type === 'category') {
        return {
            type: 'category',
            clientId: item.clientId,
            name: record.name,
            categoryType: record.type,
            color: record.color,
            soft: record.soft,
            icon: record.icon || 'tag',
            modifiedAt: new Date(item.modifiedAt).toISOString(),
            deleted: Boolean(record.deleted),
        };
    }
    return {
        type: item.type,
        clientId: item.clientId,
        description: record.description,
        amount: record.amount,
        category: record.category ?? null,
        paymentMethod: record.paymentMethod ?? null,
        date: record.date,
        modifiedAt: new Date(item.modifiedAt).toISOString(),
        deleted: Boolean(record.deleted),
    };
}

export function SyncProvider({ userId, children }) {
    const owner = String(userId);
    const active = useRef(false);
    const lastSyncAt = useRef(null);
    const [state, setState] = useState({
        status: navigator.onLine ? 'syncing' : 'offline',
        pending: 0,
        lastSyncAt: null,
        error: '',
    });

    const updatePending = useCallback(async () => {
        const pending = await getPendingCount(owner);
        setState((current) => ({
            ...current,
            pending,
            status: !navigator.onLine ? 'offline' : current.status === 'syncing' ? 'syncing' : pending ? 'pending' : current.status,
        }));
    }, [owner]);

    const syncNow = useCallback(async () => {
        if (active.current) return;
        if (!navigator.onLine) {
            setState((current) => ({ ...current, status: 'offline', error: '' }));
            await updatePending();
            return;
        }

        active.current = true;
        setState((current) => ({ ...current, status: 'syncing', error: '' }));
        let lastError;
        try {
            for (let attempt = 0; attempt <= RETRY_DELAYS.length; attempt += 1) {
                try {
                    const queued = await getPendingChanges(owner);
                    const response = await api.post('/api/sync', {
                        changes: queued
                            .filter((item) => item.record)
                            .sort((a, b) => Number(Boolean(b.record.deleted)) - Number(Boolean(a.record.deleted)))
                            .map(toSyncChange),
                    });
                    await applyServerSnapshot(owner, response.data.changes || [], response.data.syncedAt);
                    const pending = await getPendingCount(owner);
                    setState({
                        status: pending ? 'pending' : 'synced',
                        pending,
                        lastSyncAt: response.data.syncedAt || new Date().toISOString(),
                        error: '',
                    });
                    lastSyncAt.current = response.data.syncedAt || new Date().toISOString();
                    return;
                } catch (error) {
                    lastError = error;
                    if (attempt === RETRY_DELAYS.length || !navigator.onLine) break;
                    await wait(RETRY_DELAYS[attempt]);
                }
            }
            const pending = await getPendingCount(owner);
            setState({
                status: navigator.onLine ? 'failed' : 'offline',
                pending,
                lastSyncAt: lastSyncAt.current,
                error: lastError?.message || 'Sync failed. Try again.',
            });
        } finally {
            active.current = false;
        }
    }, [owner, updatePending]);

    useEffect(() => {
        const startupSync = window.setTimeout(syncNow, 0);
        const onOnline = () => syncNow();
        const onOffline = () => setState((current) => ({ ...current, status: 'offline' }));
        const onDataChanged = () => {
            updatePending();
            if (navigator.onLine) syncNow();
        };
        window.addEventListener('online', onOnline);
        window.addEventListener('offline', onOffline);
        window.addEventListener('expense-tracker-offline-data-change', onDataChanged);
        return () => {
            window.clearTimeout(startupSync);
            window.removeEventListener('online', onOnline);
            window.removeEventListener('offline', onOffline);
            window.removeEventListener('expense-tracker-offline-data-change', onDataChanged);
        };
    }, [syncNow, updatePending]);

    return (
        <SyncStatusContext.Provider value={{ ...state, syncNow }}>
            {children}
        </SyncStatusContext.Provider>
    );
}
