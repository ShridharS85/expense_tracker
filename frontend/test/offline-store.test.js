import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { offlineDb } from '../src/offline/database.js';
import {
    applyServerSnapshot,
    deleteCustomCategory,
    deleteTransaction,
    getPendingChanges,
    listTransactions,
    saveCustomCategory,
    saveTransaction,
} from '../src/offline/transactionStore.js';

globalThis.window = new EventTarget();
globalThis.CustomEvent = class extends Event {
    constructor(name) { super(name); }
};
const localValues = new Map();
globalThis.localStorage = {
    getItem: (key) => localValues.get(key) ?? null,
    setItem: (key, value) => localValues.set(key, String(value)),
};

test('offline writes are user-scoped, survive sync queueing, and preserve delete tombstones', async () => {
    await offlineDb.delete();
    await offlineDb.open();
    const first = await saveTransaction(11, 'expense', {
        description: 'Offline lunch',
        amount: 12.5,
        category: 'FOOD',
        date: '2026-12-29',
    });
    await saveTransaction(22, 'expense', {
        description: 'Other user record',
        amount: 8,
        category: 'FOOD',
        date: '2026-12-29',
    });

    assert.equal((await listTransactions(11, 'expense')).length, 1);
    assert.equal((await listTransactions(22, 'expense')).length, 1);

    await applyServerSnapshot(11, [{
        type: 'expense',
        clientId: first.clientId,
        serverId: 101,
        description: first.description,
        amount: first.amount,
        category: first.category,
        date: first.date,
        modifiedAt: new Date(first.modifiedAt).toISOString(),
        deleted: false,
    }], new Date().toISOString());

    assert.equal((await getPendingChanges(11)).length, 0);
    assert.equal((await listTransactions(11, 'expense'))[0].serverId, 101);

    await deleteTransaction(11, 'expense', first.clientId);
    assert.equal((await listTransactions(11, 'expense')).length, 0);
    const pending = await getPendingChanges(11);
    assert.equal(pending.length, 1);
    assert.equal(pending[0].record.deleted, true);

    localStorage.setItem('expense-tracker-active-category-user-id', '11');
    const category = await saveCustomCategory(11, {
        name: 'Pets',
        type: 'expense',
        color: '#149a52',
        soft: '#e4f6ec',
        icon: 'paw',
    });
    const queuedCategory = (await getPendingChanges(11)).find((item) => item.type === 'category');
    assert.equal(queuedCategory.record.name, 'Pets');
    await applyServerSnapshot(11, [{
        type: 'category',
        clientId: category.clientId,
        serverId: 301,
        name: category.name,
        categoryType: category.type,
        color: category.color,
        soft: category.soft,
        icon: category.icon,
        modifiedAt: new Date(category.modifiedAt).toISOString(),
        deleted: false,
    }], new Date().toISOString());
    assert.equal((await getPendingChanges(11)).some((item) => item.type === 'category'), false);
    assert.equal(JSON.parse(localStorage.getItem('expense-tracker-custom-categories:11'))[0].id, 301);

    await deleteCustomCategory(11, category);
    const deletedCategory = (await getPendingChanges(11)).find((item) => item.type === 'category');
    assert.equal(deletedCategory.record.deleted, true);

    await offlineDb.delete();
});
