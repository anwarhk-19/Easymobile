import { createContext, useCallback, useContext, useState } from 'react';
import Icon from '../components/icons';

const ToastContext = createContext(() => {});

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const push = useCallback((message, tone = 'success') => {
        const id = Math.random().toString(36).slice(2);
        setToasts((t) => [...t.slice(-2), { id, message, tone }]); // at most 3 on screen
        // Mark as leaving first so it can animate out, then remove.
        setTimeout(() => setToasts((t) => t.map((x) => (x.id === id ? { ...x, leaving: true } : x))), tone === 'error' ? 6000 : 3500);
        setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), (tone === 'error' ? 6000 : 3500) + 200);
    }, []);
    const tones = { success: ['bg-night-900 text-white', 'check', 'text-brand-400'], error: ['bg-red-600 text-white', 'alert', 'text-white'], info: ['bg-night-800 text-white', 'message', 'text-brand-300'] };

    return (
        <ToastContext.Provider value={push}>
            {children}
            <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6" aria-live="polite">
                {toasts.map((t) => {
                    const [cls, icon, iconCls] = tones[t.tone] || tones.success;
                    return (
                        <div key={t.id} role="status" data-leaving={t.leaving || undefined} className={`toast pointer-events-auto flex max-w-md items-start gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium shadow-[0_12px_32px_-12px_rgb(15_23_42/0.45)] ring-1 ring-white/10 ${cls}`}>
                            <Icon name={icon} className={`mt-px h-4 w-4 shrink-0 ${iconCls}`} />
                            <span>{t.message}</span>
                        </div>
                    );
                })}
            </div>
        </ToastContext.Provider>
    );
}

export const useToast = () => useContext(ToastContext);
