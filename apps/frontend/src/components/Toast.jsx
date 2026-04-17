import { useState, useEffect, useRef } from 'react';

/**
 * Toast notification component.
 * Variants: "success" | "error" | "info"
 * Auto-dismisses after 3s.
 */
export default function Toast({ message, variant = 'success', onClose }) {
    const [exiting, setExiting] = useState(false);
    const timerRef = useRef(null);

    useEffect(() => {
        timerRef.current = setTimeout(() => {
            setExiting(true);
            setTimeout(() => onClose?.(), 300);
        }, 3000);
        return () => clearTimeout(timerRef.current);
    }, [onClose]);

    const dismiss = () => {
        clearTimeout(timerRef.current);
        setExiting(true);
        setTimeout(() => onClose?.(), 300);
    };

    const colors = {
        success: 'from-emerald-500/20 to-emerald-500/5 border-emerald-500/30 text-emerald-400',
        error: 'from-rose-500/20 to-rose-500/5 border-rose-500/30 text-rose-400',
        info: 'from-violet-500/20 to-violet-500/5 border-violet-500/30 text-violet-400',
    };

    const icons = {
        success: (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
        ),
        error: (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
        ),
        info: (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
        ),
    };

    return (
        <div
            className={`fixed top-5 right-5 z-[9999] flex items-center gap-3 px-4 py-3 rounded-xl bg-gradient-to-r ${colors[variant]} border backdrop-blur-xl shadow-2xl transition-all duration-300 cursor-pointer ${exiting ? 'toast-exit' : 'toast-enter'}`}
            onClick={dismiss}
        >
            {icons[variant]}
            <span className="text-sm font-medium">{message}</span>
        </div>
    );
}

/**
 * Hook to manage toast state. Returns [toasts, showToast].
 * Usage:
 *   const [toasts, showToast] = useToast();
 *   showToast('Saved!', 'success');
 */
export function useToast() {
    const [toasts, setToasts] = useState([]);

    const showToast = (message, variant = 'success') => {
        const id = Date.now();
        setToasts(prev => [...prev, { id, message, variant }]);
    };

    const removeToast = (id) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    };

    const ToastContainer = () => (
        <>
            {toasts.map((t, i) => (
                <div key={t.id} style={{ top: `${20 + i * 64}px`, position: 'fixed', right: 20, zIndex: 9999 }}>
                    <Toast message={t.message} variant={t.variant} onClose={() => removeToast(t.id)} />
                </div>
            ))}
        </>
    );

    return [ToastContainer, showToast];
}
