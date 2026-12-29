import { createContext, useContext } from 'react';

export const SyncStatusContext = createContext(null);

export function useSyncStatus() {
    const context = useContext(SyncStatusContext);
    if (!context) throw new Error('useSyncStatus must be used inside SyncProvider.');
    return context;
}
