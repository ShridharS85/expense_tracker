import { useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';

export default function PwaControls() {
    const [installEvent, setInstallEvent] = useState(null);
    const [updateReady, setUpdateReady] = useState(false);
    const [applyUpdate, setApplyUpdate] = useState(null);

    useEffect(() => {
        const install = (event) => {
            event.preventDefault();
            setInstallEvent(event);
        };
        const update = (event) => {
            setApplyUpdate(() => event.detail?.update);
            setUpdateReady(true);
        };
        window.addEventListener('beforeinstallprompt', install);
        window.addEventListener('expense-tracker-update-ready', update);
        return () => {
            window.removeEventListener('beforeinstallprompt', install);
            window.removeEventListener('expense-tracker-update-ready', update);
        };
    }, []);

    if (updateReady) {
        return <button type="button" className="pwa-control" onClick={() => applyUpdate?.()}><RefreshCw size={15} /> Update app</button>;
    }
    if (!installEvent) return null;

    const installApp = async () => {
        await installEvent.prompt();
        await installEvent.userChoice;
        setInstallEvent(null);
    };
    return <button type="button" className="pwa-control" onClick={installApp}><Download size={15} /> Install app</button>;
}
