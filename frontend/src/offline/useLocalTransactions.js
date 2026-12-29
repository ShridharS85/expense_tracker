import { useCallback, useEffect, useState } from 'react';
import { listTransactions } from './transactionStore';

export function useLocalTransactions(userId, type) {
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const reload = useCallback(async () => {
        try {
            setTransactions(await listTransactions(userId, type));
            setError('');
        } catch (loadError) {
            console.error('Failed to read local transactions', loadError);
            setError('Could not read saved transactions on this device.');
        } finally {
            setLoading(false);
        }
    }, [userId, type]);

    useEffect(() => {
        let mounted = true;
        const load = async () => {
            try {
                const rows = await listTransactions(userId, type);
                if (mounted) {
                    setTransactions(rows);
                    setError('');
                }
            } catch (loadError) {
                console.error('Failed to read local transactions', loadError);
                if (mounted) setError('Could not read saved transactions on this device.');
            } finally {
                if (mounted) setLoading(false);
            }
        };
        load();
        const onChange = () => load();
        window.addEventListener('expense-tracker-offline-data-change', onChange);
        return () => {
            mounted = false;
            window.removeEventListener('expense-tracker-offline-data-change', onChange);
        };
    }, [userId, type]);

    return { transactions, loading, error, reload };
}
