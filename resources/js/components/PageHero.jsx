import { Link } from 'react-router-dom';
import Icon from './icons';
import { HallmarkSeal } from './Hallmark';

/** Compact dark hero for list and profile pages, matching the home page. */
export function PageHero({ eyebrow, title, subtitle, seal, back, children, image }) {
    return (
        <section className="surface-night grain specular relative overflow-clip rounded-[28px] px-5 py-6 text-white sm:px-9 sm:py-9">
            {image && <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />}
            {image && <div className="absolute inset-0 bg-gradient-to-t from-night-950 via-night-950/70 to-night-950/30" aria-hidden="true" />}
            <div className="absolute inset-0 opacity-[0.06] [background-image:linear-gradient(rgb(212_173_78)_1px,transparent_1px),linear-gradient(90deg,rgb(212_173_78)_1px,transparent_1px)] [background-size:32px_32px] [mask-image:radial-gradient(60%_80%_at_90%_0%,#000,transparent)]" aria-hidden="true" />
            {seal && <span className="seal-turn absolute right-7 top-7 hidden md:block"><HallmarkSeal size={112} {...seal} /></span>}
            <div className="hero-parallax relative max-w-2xl">
                {back && <Link to={back} className="mb-4 inline-flex min-h-10 items-center gap-1 rounded-full bg-white/[0.07] pl-2 pr-3.5 text-sm text-white/80 ring-1 ring-white/10 hover:bg-white/[0.12]"><Icon name="back" className="h-4 w-4" />Back</Link>}
                {eyebrow && <p className="eyebrow text-brand-300/90">{eyebrow}</p>}
                <h1 className="anim-enter text-title mt-2 font-semibold sm:text-[44px]">{title}</h1>
                {subtitle && <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/60">{subtitle}</p>}
                {children}
            </div>
        </section>
    );
}

/** Rounded select that matches the chips. */
export function PillSelect({ value, onChange, placeholder, options, label }) {
    return (
        <label className="relative inline-flex">
            <span className="sr-only">{label}</span>
            <select value={value} onChange={onChange} className={`min-h-10 cursor-pointer appearance-none rounded-full border-0 py-2 pl-4 pr-9 text-sm font-medium shadow-[0_0_0_1px_rgb(42_40_37/0.1)] focus:ring-2 focus:ring-brand-400 ${value ? 'bg-night-900 text-brand-200' : 'bg-white text-slate-700'}`}>
                <option value="">{placeholder}</option>
                {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <Icon name="chevron" className={`pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 rotate-90 ${value ? 'text-brand-300' : 'text-slate-400'}`} />
        </label>
    );
}

/** On/off filter chip. */
export function ToggleChip({ on, onClick, icon, children }) {
    return <button type="button" aria-pressed={on} onClick={onClick} className={`chip ${on ? 'chip-active' : ''}`}>{icon && <Icon name={icon} className="h-4 w-4" />}{children}</button>;
}

/** Editorial section: heading on the left, content on the right (as on the product page). */
export function SplitSection({ title, aside, children, className = 'mt-12' }) {
    return (
        <section className={`reveal grid gap-5 border-t border-black/[0.07] pt-9 md:grid-cols-[1fr_2fr] md:gap-12 ${className}`}>
            <div><h2 className="text-title font-semibold text-night-900">{title}</h2>{aside}</div>
            <div className="min-w-0">{children}</div>
        </section>
    );
}
