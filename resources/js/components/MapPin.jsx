import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/**
 * Map with a pin fixed in the centre (the Swiggy/Uber pattern): the customer drags the map until the
 * pin sits on their door. Reports the centre on every move. Shows the GPS accuracy circle until the
 * customer moves the map themselves.
 */
export default function MapPin({ center, accuracy, onMove }) {
    const el = useRef(null);
    const map = useRef(null);
    const circle = useRef(null);
    const [moving, setMoving] = useState(false);
    const byUser = useRef(false); // true once the customer drags the map (the pin is then theirs, not GPS)
    const onMoveRef = useRef(onMove);
    onMoveRef.current = onMove;

    useEffect(() => {
        const m = L.map(el.current, { zoomControl: true, attributionControl: true, tap: true }).setView([center.lat, center.lng], accuracy && accuracy < 150 ? 18 : 16);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
        m.on('dragstart', () => { byUser.current = true; setMoving(true); });
        m.on('zoomstart', () => setMoving(true));
        m.on('moveend', () => {
            setMoving(false);
            const c = m.getCenter();
            onMoveRef.current({ lat: +c.lat.toFixed(7), lng: +c.lng.toFixed(7) }, byUser.current);
            if (byUser.current && circle.current) { circle.current.remove(); circle.current = null; }
        });
        map.current = m;
        // The modal animates in; recalc size once it has settled.
        const t = setTimeout(() => m.invalidateSize(), 400);
        return () => { clearTimeout(t); m.remove(); map.current = null; };
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // A fresh GPS fix (e.g. "Locate me again") recentres the map and redraws the accuracy circle.
    useEffect(() => {
        const m = map.current;
        if (!m) return;
        byUser.current = false;
        m.setView([center.lat, center.lng], accuracy && accuracy < 150 ? 18 : 16, { animate: true });
        circle.current?.remove();
        circle.current = accuracy ? L.circle([center.lat, center.lng], { radius: accuracy, color: '#c49a35', weight: 1, fillColor: '#d4ad4e', fillOpacity: 0.12, interactive: false }).addTo(m) : null;
    }, [center.key]); // eslint-disable-line react-hooks/exhaustive-deps

    return (
        <div className="relative">
            <div ref={el} className="h-56 w-full sm:h-64" aria-label="Map: drag to place the pin on your exact location" />
            {/* Fixed centre pin: lifts while the map moves, drops when it stops. */}
            <div className="pointer-events-none absolute left-1/2 top-1/2 z-[500] -translate-x-1/2 -translate-y-full" aria-hidden="true">
                <div className={`transition-transform duration-200 [transition-timing-function:var(--ease-out)] ${moving ? '-translate-y-2' : ''}`}>
                    <svg width="34" height="44" viewBox="0 0 34 44"><path d="M17 43s15-14.6 15-26A15 15 0 0 0 2 17c0 11.4 15 26 15 26z" fill="#121212" stroke="#d4ad4e" strokeWidth="2" /><circle cx="17" cy="17" r="6" fill="#d4ad4e" /></svg>
                </div>
                <div className={`mx-auto -mt-1 h-1.5 rounded-full bg-black/30 blur-[1px] transition-[width,opacity] duration-200 ${moving ? 'w-2 opacity-40' : 'w-4 opacity-70'}`} />
            </div>
        </div>
    );
}
