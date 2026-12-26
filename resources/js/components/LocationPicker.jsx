import { useState } from 'react';
import Icon from './icons';
import { Button, Spinner } from './ui';

/**
 * "Use my current location" for delivery. Shares the phone's GPS pin with the order (the shop gets a
 * maps link) and, when the address box is empty, suggests a street address via OpenStreetMap.
 * The pin is optional: the typed address is always what the customer confirms.
 */
export default function LocationPicker({ value, onChange, onAddress, address }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const locate = () => {
        if (!navigator.geolocation) { setError('Location isn’t available on this device. Please type your address.'); return; }
        setBusy(true); setError('');
        navigator.geolocation.getCurrentPosition(async (pos) => {
            const loc = { lat: +pos.coords.latitude.toFixed(7), lng: +pos.coords.longitude.toFixed(7), accuracy: Math.round(pos.coords.accuracy) };
            onChange(loc);
            if (!address?.trim()) {
                try {
                    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${loc.lat}&lon=${loc.lng}`, { headers: { 'Accept-Language': 'en' } });
                    const j = await r.json();
                    if (j?.display_name) onAddress(j.display_name.split(', ').slice(0, 5).join(', '));
                } catch { /* address lookup is a convenience; the pin is already saved */ }
            }
            setBusy(false);
        }, (err) => {
            setBusy(false);
            setError(err.code === 1
                ? 'Location permission was denied. Allow location for this site in your browser settings, or type your address.'
                : 'Couldn’t get your location. Move near a window or turn on GPS, then try again.');
        }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    };

    if (!value) {
        return (
            <div>
                <Button type="button" variant="secondary" className="w-full" onClick={locate} disabled={busy}>
                    {busy ? <Spinner className="h-4 w-4" /> : <Icon name="pin" className="h-4 w-4 text-brand-600" />}
                    {busy ? 'Finding your location…' : 'Use my current location'}
                </Button>
                {error ? <p className="anim-fade mt-1.5 text-xs text-red-600">{error}</p> : <p className="mt-1.5 text-xs text-slate-500">Helps the delivery person find you. Optional.</p>}
            </div>
        );
    }

    const d = 0.0035; // ~350 m around the pin
    const bbox = [value.lng - d, value.lat - d, value.lng + d, value.lat + d].join(',');
    return (
        <div className="anim-enter overflow-hidden rounded-xl border border-slate-200">
            <iframe title="Your delivery location" loading="lazy" className="pointer-events-none block h-36 w-full border-0 grayscale-[30%]"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${value.lat},${value.lng}`} />
            <div className="flex items-center justify-between gap-2 bg-slate-50 px-3 py-2 text-xs">
                <span className="flex min-w-0 items-center gap-1.5 text-slate-700"><Icon name="check" className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span className="truncate">Location pinned{value.accuracy ? ` · within ${value.accuracy < 1000 ? `${value.accuracy} m` : `${(value.accuracy / 1000).toFixed(1)} km`}` : ''}</span></span>
                <span className="flex shrink-0 gap-3 font-semibold">
                    <button type="button" className="text-brand-700" onClick={locate}>{busy ? 'Updating…' : 'Update'}</button>
                    <button type="button" className="text-slate-500" onClick={() => onChange(null)}>Remove</button>
                </span>
            </div>
        </div>
    );
}
