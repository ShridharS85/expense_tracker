import Dexie from 'dexie';

class ExpenseTrackerDatabase extends Dexie {
    constructor() {
        super('expense-tracker-offline');
        this.version(1).stores({
            transactions: '&key,userId,[userId+type+date],modifiedAt,deleted',
            syncQueue: '++id,&queueKey,userId,queuedAt',
            categories: '&key,userId,type',
            settings: '&key,userId,setting',
            syncMeta: '&key,userId',
        });
    }
}

export const offlineDb = new ExpenseTrackerDatabase();
