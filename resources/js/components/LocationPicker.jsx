import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import Icon from './icons';
import { Button, Spinner } from './ui';

const MapPin = lazy(() => import('./MapPin'));
const BHATKAL = { lat: 13.9853, lng: 74.556 }; // starting point for "Pick on map" without GPS
const GOOD_ENOUGH_M = 20; // stop listening once GPS is this accurate
const LISTEN_MS = 12000; // otherwise keep the best reading from this long

const fmt = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`);

/**
 * Delivery location. GPS alone is often off by tens or hundreds of metres (the first answer usually comes
 * from Wi-Fi or the mobile network), so: listen for a few seconds and keep the most accurate reading, then
 * show a map with a fixed centre pin that the customer drags onto their exact door.
 * value: { lat, lng, accuracy (null once placed by hand), adjusted }
 */
export default function LocationPicker({ value, onChange, onAddress, address }) {
    const [phase, setPhase] = useState(value ? 'map' : 'idle'); // idle | locating | map
    const [live, setLive] = useState(null); // accuracy while locating
    const [center, setCenter] = useState(value ? { ...value, key: 1 } : null);
    const [error, setError] = useState('');
    const watch = useRef(null);
    const lastAuto = useRef(''); // last address we filled in, so we only replace our own suggestion
    const geoTimer = useRef(null);
    const addressRef = useRef(address);
    addressRef.current = address;

    useEffect(() => () => { if (watch.current != null) navigator.geolocation?.clearWatch(watch.current); clearTimeout(geoTimer.current); }, []);

    const suggestAddress = (lat, lng) => {
        const current = (addressRef.current || '').trim();
        if (current && current !== lastAuto.current) return; // the customer typed their own address: leave it
        clearTimeout(geoTimer.current);
        geoTimer.current = setTimeout(async () => {
            try {
                const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${lat}&lon=${lng}`, { headers: { 'Accept-Language': 'en' } });
                const j = await r.json();
                if (j?.display_name) { const a = j.display_name.split(', ').slice(0, 5).join(', '); lastAuto.current = a; onAddress(a); }
            } catch { /* convenience only */ }
        }, 600);
    };

    const locate = () => {
        if (!navigator.geolocation) { setError('Location isn’t available on this device. Use “Pick on map” instead.'); return; }
        setError(''); setPhase((p) => (p === 'map' ? 'map' : 'locating')); setLive(null);
        let best = null;
        const started = Date.now();
        const finish = () => {
            if (watch.current != null) { navigator.geolocation.clearWatch(watch.current); watch.current = null; }
            if (!best) return;
            const loc = { lat: +best.latitude.toFixed(7), lng: +best.longitude.toFixed(7), accuracy: Math.round(best.accuracy), adjusted: false };
            setCenter({ ...loc, key: Date.now() });
            onChange(loc);
            setPhase('map'); setLive(null);
            suggestAddress(loc.lat, loc.lng);
        };
        if (watch.current != null) navigator.geolocation.clearWatch(watch.current);
        watch.current = navigator.geolocation.watchPosition((pos) => {
            if (!best || pos.coords.accuracy < best.accuracy) best = pos.coords;
            setLive(Math.round(best.accuracy));
            if (best.accuracy <= GOOD_ENOUGH_M || Date.now() - started > LISTEN_MS) finish();
        }, (err) => {
            if (best) { finish(); return; }
            if (watch.current != null) { navigator.geolocation.clearWatch(watch.current); watch.current = null; }
            setPhase((p) => (p === 'locating' ? 'idle' : p));
            setError(err.code === 1
                ? 'Location permission is off. Allow location (and “Precise”) for this site or app, or use “Pick on map”.'
                : 'Couldn’t get a GPS fix. Turn on location, step near a window, or use “Pick on map”.');
        }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
        // Stop after the listening window even if readings stop coming.
        setTimeout(() => { if (watch.current != null) finish(); }, LISTEN_MS + 500);
    };

    const pickOnMap = () => {
        setError('');
        const start = value || BHATKAL;
        setCenter({ ...start, accuracy: null, key: Date.now() });
        onChange({ lat: start.lat, lng: start.lng, accuracy: null, adjusted: true });
        setPhase('map');
    };

    const onMove = (c, byUser) => {
        onChange({ lat: c.lat, lng: c.lng, accuracy: byUser ? null : (center?.accuracy ?? null), adjusted: byUser || !!value?.adjusted });
        if (byUser) suggestAddress(c.lat, c.lng);
    };

    if (phase === 'idle') {
        return (
            <div>
                <div className="grid grid-cols-[1fr_auto] gap-2">
                    <Button type="button" variant="secondary" onClick={locate}><Icon name="pin" className="h-4 w-4 text-brand-600" />Use my current location</Button>
                    <Button type="button" variant="ghost" onClick={pickOnMap}>Pick on map</Button>
                </div>
                {error ? <p className="anim-fade mt-1.5 text-xs text-red-600">{error}</p> : <p className="mt-1.5 text-xs text-slate-500">Helps the delivery person find your door. Optional.</p>}
            </div>
        );
    }

    if (phase === 'locating') {
        return (
            <div className="anim-fade flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                <Spinner className="h-4 w-4 text-brand-600" />
                <span>{live ? <>Improving accuracy… <b className="tabular">±{fmt(live)}</b></> : 'Finding your location…'}</span>
            </div>
        );
    }

    const approx = value && !value.adjusted && value.accuracy > 50;
    return (
        <div className="anim-enter overflow-hidden rounded-xl border border-slate-200">
            <Suspense fallback={<div className="skeleton h-56 sm:h-64" />}>
                {center && <MapPin center={center} accuracy={center.accuracy} onMove={onMove} />}
            </Suspense>
            <div className={`px-3 py-2 text-xs ${approx ? 'bg-amber-50 text-amber-900' : 'bg-slate-50 text-slate-700'}`}>
                <p className="flex items-start gap-1.5">
                    <Icon name={approx ? 'alert' : 'check'} className={`mt-px h-4 w-4 shrink-0 ${approx ? 'text-amber-600' : 'text-emerald-600'}`} />
                    <span>{approx ? <>Your location is approximate (±{fmt(value.accuracy)}). <b>Drag the map so the pin is on your door.</b></>
                        : value?.adjusted ? 'Pin placed by you. Drag the map to fine-tune.'
                            : `Location found (±${fmt(value?.accuracy || 0)}). Drag the map to fine-tune.`}</span>
                </p>
                <div className="mt-1.5 flex gap-4 pl-5 font-semibold">
                    <button type="button" className="text-brand-700" onClick={locate}>{live ? `Locating… ±${fmt(live)}` : 'Locate me again'}</button>
                    <button type="button" className="text-slate-500" onClick={() => { onChange(null); setPhase('idle'); }}>Remove</button>
                </div>
            </div>
        </div>
    );
}
