/** Guest orders placed on this device: [{ reference, token, shop, created_at }]. Kept so guests can find their tracking pages again. */
const KEY = 'bmh_guest_orders';

export function guestOrders() {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}

export function rememberGuestOrder(entry) {
    try {
        const list = guestOrders().filter((o) => o.reference !== entry.reference);
        localStorage.setItem(KEY, JSON.stringify([{ ...entry, created_at: new Date().toISOString() }, ...list].slice(0, 30)));
    } catch { /* private mode: the link in the URL still works */ }
}

export const trackPath = (o) => `/track/${o.reference}?t=${encodeURIComponent(o.token)}`;
