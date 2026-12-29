import { CheckCircle2, Cloud, RefreshCw, WifiOff } from 'lucide-react';
import { useSyncStatus } from '../offline/syncStatusContext';
import './SyncStatusCard.css';

function SyncStatusCard() {
    const sync = useSyncStatus();
    const offline = sync.status === 'offline' || !navigator.onLine;
    const status = sync.status === 'syncing'
        ? 'Syncing'
        : sync.status === 'failed'
            ? 'Sync failed'
            : offline
                ? 'Offline'
                : sync.pending
                    ? `${sync.pending} change${sync.pending === 1 ? '' : 's'} pending`
                    : 'Synced';
    const detail = sync.status === 'failed'
        ? (sync.error || 'Could not sync. Try again.')
        : offline
            ? 'Changes stay saved on this device and sync when you are online.'
            : sync.pending
                ? 'Your changes are saved here and will sync automatically.'
                : sync.status === 'syncing'
                    ? 'Checking for updates and sending saved changes.'
                    : 'Your data is up to date.';

    return (
        <section className="surface-card sync-status-card" aria-label="Data sync">
            <span className={`sync-status-icon ${offline ? 'is-offline' : ''}`}>
                {offline ? <WifiOff size={20} /> : sync.status === 'synced' ? <CheckCircle2 size={20} /> : <Cloud size={20} />}
            </span>
            <div className="sync-status-copy">
                <h3>Sync &amp; offline data</h3>
                <strong aria-live="polite">{status}</strong>
                <p>{detail}</p>
                {sync.lastSyncAt && <small>Last synced {new Date(sync.lastSyncAt).toLocaleString()}</small>}
            </div>
            <button
                className="sync-status-action"
                type="button"
                onClick={sync.syncNow}
                disabled={sync.status === 'syncing' || offline}
            >
                <RefreshCw size={16} className={sync.status === 'syncing' ? 'is-spinning' : ''} />
                {sync.status === 'failed' ? 'Retry sync' : 'Sync now'}
            </button>
        </section>
    );
}

export default SyncStatusCard;
