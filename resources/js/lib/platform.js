/** True inside the Android app (Capacitor WebView). */
export const inApp = () => typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.();
