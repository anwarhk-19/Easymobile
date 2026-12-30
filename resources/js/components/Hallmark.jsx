import { useId } from 'react';
import Icon from './icons';

/**
 * Gold hallmark: the engraved purity stamp on Indian gold jewellery, used as our trust mark.
 * HallmarkSeal: round stamp with a milled edge and text around the ring.
 * HallmarkStrip: the rectangular, segmented stamp (like "BIS | 22K916 | HUID").
 */
export function HallmarkSeal({ size = 120, ring = 'VERIFIED LOCAL SHOPS', sub = 'BHATKAL', icon = 'check', className = '', stamp = true }) {
    const id = useId().replace(/:/g, '');
    const text = `${ring} ✦ ${sub} ✦ `;
    const ticks = Array.from({ length: 72 }, (_, i) => i * 5);
    return (
        <svg width={size} height={size} viewBox="0 0 120 120" className={`${stamp ? 'hallmark-stamp' : ''} ${className}`} role="img" aria-label={`${ring}, ${sub}`}>
            <defs>
                <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#f6e7b8" /><stop offset=".35" stopColor="#d4ad4e" /><stop offset=".6" stopColor="#8f6d1f" /><stop offset=".85" stopColor="#e0c375" /><stop offset="1" stopColor="#b08a2c" />
                </linearGradient>
                <path id={`p${id}`} d="M60 60m-41 0a41 41 0 1 1 82 0a41 41 0 1 1-82 0" />
                <filter id={`e${id}`} x="-10%" y="-10%" width="120%" height="120%">
                    <feGaussianBlur in="SourceAlpha" stdDeviation="0.7" result="h" />
                    <feSpecularLighting in="h" surfaceScale="2.2" specularConstant="1.15" specularExponent="24" lightingColor="#fff4d6" result="s">
                        <fePointLight x="10" y="-20" z="70" />
                    </feSpecularLighting>
                    <feComposite in="s" in2="SourceAlpha" operator="in" result="sc" />
                    <feComposite in="SourceGraphic" in2="sc" operator="arithmetic" k1="0" k2="1" k3="0.85" k4="0" />
                </filter>
            </defs>
            <g filter={`url(#e${id})`}>
            {/* Milled edge */}
            <g stroke={`url(#g${id})`} strokeWidth="1.2" strokeLinecap="round">
                {ticks.map((a) => <line key={a} x1="60" y1="3" x2="60" y2="7" transform={`rotate(${a} 60 60)`} />)}
            </g>
            <circle cx="60" cy="60" r="52" fill="none" stroke={`url(#g${id})`} strokeWidth="2" />
            <circle cx="60" cy="60" r="31" fill="none" stroke={`url(#g${id})`} strokeWidth="1" />
            <text fontFamily="Geist, ui-sans-serif, sans-serif" fontSize="8.4" fontWeight="600" fill={`url(#g${id})`}>
                <textPath href={`#p${id}`} startOffset="0" textLength="254" lengthAdjust="spacing">{text}</textPath>
            </text>
            {/* Centre: the mark */}
            <g transform="translate(46 46) scale(1.17)" fill="none" stroke={`url(#g${id})`} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d={ICON_PATHS[icon] || ICON_PATHS.check} />
            </g>
            </g>
        </svg>
    );
}

const ICON_PATHS = {
    check: 'M4 12.5l4.5 4.5L20 6.5',
    store: 'M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6',
    phone: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2',
};

/** Segmented stamp: [mark | text | text]. dark = on black surfaces. */
export function HallmarkStrip({ items, dark = false, className = '' }) {
    return (
        <ul className={`hallmark-strip sheen ${dark ? 'hallmark-strip-dark' : 'pbr-gold'} ${className}`}>
            <li className="hallmark-strip-mark" aria-hidden="true"><svg viewBox="0 0 24 24" className="h-3.5 w-3.5"><path d="M12 3 21 19H3z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" /></svg></li>
            {items.filter(Boolean).map(([icon, label]) => (
                <li key={label}>{icon && <Icon name={icon} className="h-3.5 w-3.5 shrink-0" />}<span>{label}</span></li>
            ))}
        </ul>
    );
}
