import { offlineDb } from './database.js';
import { remoteWins, shouldAcknowledge } from './merge.js';
import { replaceCustomCategoriesForUser } from '../utils/categories.js';

function makeClientId() {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map((value) => value.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function transactionKey(userId, type, clientId) {
    return `${userId}|${type}|${clientId}`;
}

function categoryKey(userId, clientId) {
    return `${userId}|category|${clientId}`;
}

function notifyChange() {
    window.dispatchEvent(new Event('expense-tracker-offline-data-change'));
}

export async function listTransactions(userId, type) {
    if (userId === undefined || userId === null) return [];
    const rows = await offlineDb.transactions.where('userId').equals(String(userId)).toArray();
    return rows
        .filter((row) => !row.deleted && (!type || row.type === type))
        .sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.modifiedAt - a.modifiedAt);
}

export async function saveTransaction(userId, type, values, clientId = values.clientId) {
    const owner = String(userId);
    const id = clientId || makeClientId();
    const key = transactionKey(owner, type, id);
    const existing = await offlineDb.transactions.get(key);
    const modifiedAt = Math.max(Date.now(), Number(existing?.modifiedAt || 0) + 1);
    const row = {
        ...existing,
        ...values,
        key,
        userId: owner,
        type,
        clientId: id,
        id: existing?.serverId ?? existing?.id ?? id,
        serverId: existing?.serverId ?? null,
        deleted: false,
        modifiedAt,
        syncState: 'pending',
    };

    await offlineDb.transaction('rw', offlineDb.transactions, offlineDb.syncQueue, async () => {
        await offlineDb.transactions.put(row);
        const queueKey = key;
        const queued = await offlineDb.syncQueue.where('queueKey').equals(queueKey).first();
        await offlineDb.syncQueue.put({
            ...(queued || {}),
            queueKey,
            userId: owner,
            type,
            clientId: id,
            modifiedAt,
            queuedAt: Date.now(),
        });
    });
    notifyChange();
    return row;
}

export async function saveCustomCategory(userId, values, clientId = values.clientId) {
    const owner = String(userId);
    const id = clientId || makeClientId();
    const key = categoryKey(owner, id);
    const existing = await offlineDb.categories.get(key);
    const modifiedAt = Math.max(Date.now(), Number(existing?.modifiedAt || 0) + 1);
    const row = {
        ...existing,
        ...values,
        key,
        userId: owner,
        clientId: id,
        id: existing?.id ?? values.id ?? id,
        serverId: existing?.serverId ?? values.serverId ?? (typeof values.id === 'number' ? values.id : null),
        deleted: false,
        modifiedAt,
        syncState: 'pending',
    };

    await offlineDb.transaction('rw', offlineDb.categories, offlineDb.syncQueue, async () => {
        await offlineDb.categories.put(row);
        const queued = await offlineDb.syncQueue.where('queueKey').equals(key).first();
        await offlineDb.syncQueue.put({
            ...(queued || {}),
            queueKey: key,
            userId: owner,
            type: 'category',
            clientId: id,
            modifiedAt,
            queuedAt: Date.now(),
        });
    });
    notifyChange();
    return row;
}

export async function deleteCustomCategory(userId, category) {
    const owner = String(userId);
    const clientId = category.clientId || (typeof category.id === 'string' ? category.id : makeClientId());
    const key = categoryKey(owner, clientId);
    const existing = await offlineDb.categories.get(key);
    const modifiedAt = Math.max(Date.now(), Number(existing?.modifiedAt || 0) + 1);
    const row = {
        ...category,
        ...existing,
        key,
        userId: owner,
        clientId,
        id: existing?.id ?? category.id ?? clientId,
        serverId: existing?.serverId ?? category.serverId ?? (typeof category.id === 'number' ? category.id : null),
        deleted: true,
        modifiedAt,
        syncState: 'pending',
    };

    await offlineDb.transaction('rw', offlineDb.categories, offlineDb.syncQueue, async () => {
        await offlineDb.categories.put(row);
        const queued = await offlineDb.syncQueue.where('queueKey').equals(key).first();
        await offlineDb.syncQueue.put({
            ...(queued || {}),
            queueKey: key,
            userId: owner,
            type: 'category',
            clientId,
            modifiedAt,
            queuedAt: Date.now(),
        });
    });
    notifyChange();
}

export async function deleteTransaction(userId, type, clientId) {
    const owner = String(userId);
    const key = transactionKey(owner, type, clientId);
    const existing = await offlineDb.transactions.get(key);
    if (!existing) return;
    const modifiedAt = Math.max(Date.now(), Number(existing.modifiedAt || 0) + 1);
    await offlineDb.transaction('rw', offlineDb.transactions, offlineDb.syncQueue, async () => {
        await offlineDb.transactions.put({ ...existing, deleted: true, modifiedAt, syncState: 'pending' });
        const queued = await offlineDb.syncQueue.where('queueKey').equals(key).first();
        await offlineDb.syncQueue.put({
            ...(queued || {}),
            queueKey: key,
            userId: owner,
            type,
            clientId,
            modifiedAt,
            queuedAt: Date.now(),
        });
    });
    notifyChange();
}

export async function getPendingChanges(userId) {
    if (userId === undefined || userId === null) return [];
    const queued = await offlineDb.syncQueue.where('userId').equals(String(userId)).toArray();
    return Promise.all(queued.map(async (item) => ({
        ...item,
        record: item.type === 'category'
            ? await offlineDb.categories.get(item.queueKey)
            : await offlineDb.transactions.get(item.queueKey),
    })));
}

export async function getPendingCount(userId) {
    return (await getPendingChanges(userId)).length;
}

export async function applyServerSnapshot(userId, changes, syncedAt) {
    const owner = String(userId);
    await offlineDb.transaction('rw', offlineDb.transactions, offlineDb.categories, offlineDb.syncQueue, offlineDb.syncMeta, async () => {
        for (const change of changes) {
            const type = String(change.type).toLowerCase();
            if (type === 'category') {
                if (!change.clientId) continue;
                const key = categoryKey(owner, change.clientId);
                const local = await offlineDb.categories.get(key);
                const remote = {
                    ...change,
                    key,
                    userId: owner,
                    type: change.categoryType,
                    id: change.serverId ?? change.clientId,
                    serverId: change.serverId ?? null,
                    modifiedAt: Date.parse(change.modifiedAt),
                    syncState: 'synced',
                };
                const pending = await offlineDb.syncQueue.where('queueKey').equals(key).first();

                if (remoteWins(local, remote)) {
                    await offlineDb.categories.put(remote);
                }
                if (pending && shouldAcknowledge(pending, remote)) {
                    await offlineDb.syncQueue.delete(pending.id);
                    const current = await offlineDb.categories.get(key);
                    if (current) await offlineDb.categories.put({ ...current, syncState: 'synced' });
                }
                continue;
            }
            if (type !== 'expense' && type !== 'income') continue;
            const clientId = change.clientId;
            const key = transactionKey(owner, type, clientId);
            const local = await offlineDb.transactions.get(key);
            const remote = {
                ...change,
                key,
                userId: owner,
                type,
                clientId,
                id: change.serverId ?? clientId,
                serverId: change.serverId ?? null,
                modifiedAt: Date.parse(change.modifiedAt),
                syncState: 'synced',
            };
            const pending = await offlineDb.syncQueue.where('queueKey').equals(key).first();

            if (remoteWins(local, remote)) {
                await offlineDb.transactions.put(remote);
            }
            if (pending && shouldAcknowledge(pending, remote)) {
                await offlineDb.syncQueue.delete(pending.id);
                const current = await offlineDb.transactions.get(key);
                if (current) await offlineDb.transactions.put({ ...current, syncState: 'synced' });
            }
        }
        await offlineDb.syncMeta.put({
            key: `last-sync:${owner}`,
            userId: owner,
            lastSyncAt: syncedAt || new Date().toISOString(),
        });
        const categories = await offlineDb.categories.where('userId').equals(owner).toArray();
        replaceCustomCategoriesForUser(owner, categories
            .filter((category) => !category.deleted)
            .map(({ id, clientId, name, type, color, soft, icon }) => ({
                id,
                clientId,
                name,
                type,
                color,
                soft,
                icon,
            })));
    });
    notifyChange();
}

export async function mirrorUserData(userId, customCategories, settings) {
    const owner = String(userId);
    await offlineDb.transaction('rw', offlineDb.categories, offlineDb.syncQueue, offlineDb.settings, async () => {
        const existingCategories = await offlineDb.categories.where('userId').equals(owner).toArray();
        const queued = await offlineDb.syncQueue.where('userId').equals(owner).toArray();
        const pendingCategoryKeys = new Set(queued.filter((item) => item.type === 'category').map((item) => item.queueKey));
        await offlineDb.categories.where('userId').equals(owner).delete();
        for (const category of existingCategories) {
            if (pendingCategoryKeys.has(category.key)) await offlineDb.categories.put(category);
        }
        for (const category of customCategories) {
            const clientId = category.clientId || (typeof category.id === 'string' ? category.id : makeClientId());
            const key = categoryKey(owner, clientId);
            if (pendingCategoryKeys.has(key)) continue;
            const timestamp = typeof category.modifiedAt === 'number'
                ? category.modifiedAt
                : Date.parse(category.modifiedAt);
            await offlineDb.categories.put({
                ...category,
                key,
                userId: owner,
                clientId,
                serverId: category.serverId ?? (typeof category.id === 'number' ? category.id : null),
                modifiedAt: Number.isFinite(timestamp) ? timestamp : Date.now(),
                deleted: false,
                syncState: 'synced',
            });
        }
        for (const [setting, value] of Object.entries(settings)) {
            await offlineDb.settings.put({
                key: `${owner}|${setting}`,
                userId: owner,
                setting,
                value,
            });
        }
    });
}

export async function saveUserSettings(userId, settings) {
    const owner = String(userId);
    await offlineDb.transaction('rw', offlineDb.settings, async () => {
        for (const [setting, value] of Object.entries(settings)) {
            await offlineDb.settings.put({
                key: `${owner}|${setting}`,
                userId: owner,
                setting,
                value,
            });
        }
    });
}

export async function readLastSync(userId) {
    const row = await offlineDb.syncMeta.get(`last-sync:${String(userId)}`);
    return row?.lastSyncAt ?? null;
}
