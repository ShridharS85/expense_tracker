import { registerSW } from 'virtual:pwa-register';

const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
        window.dispatchEvent(new CustomEvent('expense-tracker-update-ready', {
            detail: { update: () => updateSW(true) },
        }));
    },
});
