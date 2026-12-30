import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import Icon from './icons';
import SearchBar from './SearchBar';
import { HallmarkSeal } from './Hallmark';
import { Badge, Loading } from './ui';
import { homeFor, useAuth } from '../lib/auth';
import { useMeta } from '../lib/hooks';
import { label } from '../lib/format';
import { guestOrders } from '../lib/guestOrders';

/** Re-mounts on route change so each page rises in (260ms; fades only with reduced motion). */
function RouteFade({ children }) {
    const { pathname } = useLocation();
    return <div key={pathname} className="anim-enter">{children}</div>;
}

export function Logo({ light }) {
    return (
        <Link to="/" className="flex items-center gap-2" aria-label="Bhatkal Mobile Hub home">
            <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-gradient-to-br from-night-700 to-night-950 text-brand-300 ring-1 ring-brand-500/30 shadow-sm"><Icon name="smartphone" className="h-5 w-5" strokeWidth={2} /></span>
            <span className={`text-[17px] font-semibold leading-tight tracking-[-0.03em] ${light ? 'text-white' : 'text-night-900'}`}>Bhatkal<span className="font-display text-[19px] italic tracking-normal text-brand-600"> Mobile Hub</span></span>
        </Link>
    );
}

function NotificationBell() {
    const { user } = useAuth();
    if (!user) return null;
    return (
        <Link to="/notifications" className="relative rounded-xl p-2 text-slate-600 hover:bg-slate-100" aria-label={`Notifications (${user.unread_notifications} unread)`}>
            <Icon name="bell" />
            {user.unread_notifications > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{user.unread_notifications}</span>}
        </Link>
    );
}

export function PublicLayout() {
    const { user } = useAuth();
    const meta = useMeta();
    const loc = useLocation();
    useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [loc.pathname]); // jump, don't glide, on page change
    // After scrolling past the top of the page, a compact search bar slides in under the header
    // (not on pages that already have their own search box at the top).
    const [scrolled, setScrolled] = useState(false);
    useEffect(() => {
        let ticking = false;
        const onScroll = () => {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(() => { setScrolled(window.scrollY > 280); ticking = false; });
        };
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);
    // Specular highlight: tell the surface under the pointer where the light is (mouse/trackpad only).
    useEffect(() => {
        if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;
        let frame = 0;
        const onMove = (e) => {
            if (frame) return;
            frame = requestAnimationFrame(() => {
                frame = 0;
                const el = e.target.closest?.('.specular');
                if (!el) return;
                const r = el.getBoundingClientRect();
                el.style.setProperty('--mx', `${e.clientX - r.left}px`);
                el.style.setProperty('--my', `${e.clientY - r.top}px`);
            });
        };
        window.addEventListener('pointermove', onMove, { passive: true });
        return () => { window.removeEventListener('pointermove', onMove); cancelAnimationFrame(frame); };
    }, []);
    // Scroll reveals for browsers without CSS scroll timelines: fade elements in as they appear.
    useEffect(() => {
        if (window.CSS?.supports?.('animation-timeline: view()') || !('IntersectionObserver' in window)) return undefined;
        document.documentElement.classList.add('io-reveal');
        const io = new IntersectionObserver((entries) => entries.forEach((e) => {
            if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
        }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
        const watch = (root) => root.querySelectorAll?.('.reveal:not(.is-in), .reveal-soft:not(.is-in)').forEach((el) => io.observe(el));
        watch(document);
        // New content (next page of results, route changes) gets picked up too.
        const mo = new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach((n) => {
            if (n.nodeType !== 1) return;
            if (n.matches('.reveal, .reveal-soft')) io.observe(n);
            watch(n);
        })));
        mo.observe(document.body, { childList: true, subtree: true });
        return () => { io.disconnect(); mo.disconnect(); };
    }, []);
    const showSearch = scrolled && !['/search', '/login', '/track'].includes(loc.pathname);
    // Sticky side panels sit below the docked search bar while it is showing.
    useEffect(() => {
        document.documentElement.classList.toggle('search-docked', showSearch);
        return () => document.documentElement.classList.remove('search-docked');
    }, [showSearch]);
    const nav = [['/', 'home', 'Home'], ['/search', 'search', 'Search'], ['/repairs', 'wrench', 'Repairs'],
        ...(user?.role === 'customer' ? [['/orders', 'bag', 'Orders']] : !user && guestOrders().length ? [['/track', 'bag', 'Orders']] : []),
        [user ? (user.role === 'customer' ? '/account' : homeFor(user.role)) : '/login', 'user', user ? (user.role === 'customer' ? 'Account' : 'My portal') : 'Sign in']];

    return (
        <div className="min-h-screen pb-20 md:pb-0">
            <header className="header-lift sticky top-0 z-30 border-b border-black/[0.06] bg-paper/80 backdrop-blur-xl backdrop-saturate-150">
                <div {...(!showSearch && { inert: '', 'aria-hidden': true })}
                    className={`absolute inset-x-0 top-full border-b border-black/[0.06] bg-paper shadow-[0_10px_24px_-16px_rgb(42_40_37/0.35)] transition-[transform,opacity] duration-200 [transition-timing-function:var(--ease-out)] ${showSearch ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'}`}>
                    <div className="mx-auto max-w-3xl px-4 py-2"><SearchBar key={loc.pathname} compact /></div>
                </div>
                <div className="scroll-progress pointer-events-none absolute inset-x-0 bottom-[-1px] h-[2px] bg-gradient-to-r from-brand-700 via-brand-300 to-brand-500" aria-hidden="true" />
                <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
                    <div className="flex items-center gap-8">
                        <Logo />
                        <nav className="hidden items-center gap-0.5 rounded-full bg-black/[0.04] p-1 text-sm font-medium text-slate-600 md:flex">
                            {[['/search', 'Products'], ['/shops', 'Shops'], ['/repairs', 'Repairs']].map(([to, t]) => (
                                <NavLink key={to} to={to} className={({ isActive }) => `rounded-full px-3.5 py-1.5 transition-colors duration-150 ${isActive ? 'bg-white text-night-900 shadow-[0_1px_2px_rgb(0_0_0/0.08)]' : 'hover:text-night-900'}`}>{t}</NavLink>
                            ))}
                        </nav>
                    </div>
                    <div className="flex items-center gap-1">
                        <NotificationBell />
                        {user ? (
                            <Link to={user.role === 'customer' ? '/account' : homeFor(user.role)} className="hidden items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 md:flex"><Icon name="user" className="h-4 w-4" />{user.role === 'customer' ? user.name.split(' ')[0] : `${label(user.role)} portal`}</Link>
                        ) : (
                            <Link to="/login" className="hidden pressable rounded-full bg-night-900 px-4 py-2 text-sm font-medium text-brand-200 hover:bg-night-700 md:block">Sign in</Link>
                        )}
                    </div>
                </div>
            </header>
            <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6"><RouteFade><Outlet /></RouteFade></main>
            <footer className="mt-16 hidden border-t border-black/[0.06] md:block">
                <div className="mx-auto flex max-w-7xl flex-wrap items-start justify-between gap-10 px-6 py-10 text-sm text-slate-600">
                    <div className="flex max-w-md items-start gap-5"><div><Logo /><p className="mt-3 leading-relaxed">Phones, accessories and repairs from local shops in {meta?.settings?.default_city || 'Bhatkal'}.</p></div><HallmarkSeal size={84} ring="VERIFIED LOCAL SHOPS" sub={(meta?.settings?.default_city || 'Bhatkal').toUpperCase()} icon="store" stamp={false} className="-rotate-6 shrink-0 opacity-90" /></div>
                    <div className="flex gap-16">
                        <div className="space-y-2.5"><p className="eyebrow text-slate-400">Shop</p><Link to="/search" className="block hover:text-night-900">All products</Link><Link to="/repairs" className="block hover:text-night-900">Repairs</Link><Link to="/track" className="block hover:text-night-900">Track an order</Link><Link to="/app" className="block font-medium text-brand-700 hover:text-brand-800">Android app</Link></div>
                        <div className="space-y-2.5"><p className="eyebrow text-slate-400">Business</p><Link to="/login?role=merchant" className="block hover:text-night-900">List your shop</Link><Link to="/login?role=technician" className="block hover:text-night-900">Join as a technician</Link><Link to="/staff" className="block hover:text-night-900">Staff sign in</Link></div>
                        <div className="space-y-2.5"><p className="eyebrow text-slate-400">Help</p><Link to="/support" className="block hover:text-night-900">Support &amp; complaints</Link>{meta?.settings?.support_email && <a className="block hover:text-night-900" href={`mailto:${meta.settings.support_email}`}>{meta.settings.support_email}</a>}</div>
                    </div>
                </div>
                <div className="mx-auto max-w-7xl border-t border-black/[0.05] px-6 py-4 text-xs text-slate-400">© {new Date().getFullYear()} Bhatkal Mobile Hub</div>
            </footer>
            <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-black/[0.06] bg-paper/85 backdrop-saturate-150 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden [&>a]:flex-1" aria-label="Main">
                {nav.map(([to, icon, t]) => (
                    <NavLink key={t} to={to} end={to === '/'} className={({ isActive }) => `pressable group flex flex-col items-center gap-0.5 py-1.5 text-[11px] font-semibold ${isActive ? 'text-night-900' : 'text-slate-500'}`}>
                        {({ isActive }) => (<>
                            <span className={`flex h-7 w-12 items-center justify-center rounded-full transition-[background-color,color] duration-200 ${isActive ? 'bg-night-900 text-brand-300' : ''}`}><Icon name={icon} className="h-5 w-5" /></span>{t}
                        </>)}
                    </NavLink>
                ))}
            </nav>
        </div>
    );
}

export function RequireAuth({ roles, children }) {
    const { user, ready } = useAuth();
    const loc = useLocation();
    if (!ready) return <Loading />;
    if (!user) return <Navigate to={`${roles?.some((r) => ['admin', 'support'].includes(r)) ? '/staff' : '/login'}?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
    if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
    return children || <Outlet />;
}

// `tabs`: the sections shown in the phone bottom bar (everything else is under "More").
const PORTALS = {
    merchant: { title: 'Shop', tabs: ['', 'products', 'orders', 'enquiries'], nav: [['', 'home', 'Home'], ['products', 'box', 'Products'], ['orders', 'bag', 'Orders'], ['enquiries', 'message', 'Enquiries'], ['reports', 'chart', 'Reports'], ['settlements', 'rupee', 'Settlements'], ['shop', 'store', 'Shop profile']] },
    technician: { title: 'Technician', tabs: ['', 'repairs', 'reports'], nav: [['', 'home', 'Home'], ['repairs', 'wrench', 'Jobs'], ['reports', 'chart', 'Reports'], ['profile', 'user', 'Profile']] },
    admin: {
        title: 'Admin',
        tabs: ['', 'tickets', 'orders', 'shops'],
        nav: [['', 'chart', 'Dashboard'], ['shops', 'store', 'Shops'], ['technicians', 'wrench', 'Technicians'], ['users', 'user', 'Users'], ['products', 'box', 'Listings'], ['orders', 'bag', 'Orders'], ['repairs', 'tool', 'Repairs'],
            ['tickets', 'ticket', 'Complaints'], ['reviews', 'star', 'Reviews'], ['refunds', 'refresh', 'Refunds'], ['settlements', 'rupee', 'Settlements'], ['commissions', 'rupee', 'Commission'],
            ['catalogue', 'list', 'Catalogue'], ['templates', 'message', 'Templates'], ['reports', 'chart', 'Reports'], ['searches', 'search', 'Search insights'], ['logs', 'shield', 'Audit log'], ['system-logs', 'file', 'System logs'], ['integrations', 'plug', 'Integrations'], ['android-app', 'android', 'Android app'], ['settings', 'settings', 'Settings'], ['account', 'user', 'My account']],
        support: ['', 'tickets', 'orders', 'repairs', 'users', 'account'],
    },
};

export function PortalLayout({ portal }) {
    const { user, logout } = useAuth();
    const [open, setOpen] = useState(false);
    const loc = useLocation();
    const navigate = useNavigate();
    const cfg = PORTALS[portal];
    useEffect(() => { setOpen(false); }, [loc.pathname]);
    const items = cfg.nav.filter(([p]) => !(portal === 'admin' && user?.role === 'support') || cfg.support.includes(p));
    const tabs = items.filter(([p]) => cfg.tabs.includes(p)).slice(0, 4);
    const more = items.filter((i) => !tabs.includes(i));
    const to = (p) => `/${portal}${p ? '/' + p : ''}`;
    const signOut = async () => { await logout(); navigate('/'); };

    const sidebar = (
        <nav className="space-y-0.5 p-3" aria-label={`${cfg.title} navigation`}>
            {items.map(([path, icon, t]) => (
                <NavLink key={path} to={`/${portal}${path ? '/' + path : ''}`} end={!path}
                    className={({ isActive }) => `pressable flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${isActive ? 'bg-night-900 text-brand-200 shadow-sm' : 'text-slate-600 hover:bg-slate-100'}`}>
                    <Icon name={icon} className="h-[18px] w-[18px]" />{t}
                </NavLink>
            ))}
        </nav>
    );

    return (
        <div className="min-h-screen lg:flex">
            <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
                <div className="sticky top-0 flex h-screen flex-col">
                    <div className="flex h-16 items-center border-b border-slate-100 px-4"><Logo /></div>
                    <div className="flex-1 overflow-y-auto">{sidebar}</div>
                    <div className="border-t border-slate-100 p-3">
                        <p className="px-3 text-sm font-semibold text-slate-900">{user?.name}</p>
                        <p className="px-3 text-xs text-slate-500">{label(user?.role)}</p>
                        <button onClick={async () => { await logout(); navigate('/'); }} className="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"><Icon name="logout" className="h-4 w-4" />Sign out</button>
                    </div>
                </div>
            </aside>
            {/* Phone "More" sheet */}
            {open && (
                <div className="fixed inset-0 z-50 flex items-end bg-slate-900/40 lg:hidden" onClick={() => setOpen(false)}>
                    <div className="max-h-[80vh] w-full overflow-y-auto rounded-t-3xl bg-white pb-[calc(env(safe-area-inset-bottom)+12px)] pt-2" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="More">
                        <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-slate-200" />
                        <div className="flex items-center gap-3 border-b border-slate-100 px-5 pb-3">
                            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 font-bold text-brand-700">{user?.name?.[0]}</span>
                            <span className="min-w-0"><span className="block truncate font-semibold text-slate-900">{user?.name}</span><span className="text-xs text-slate-500">{label(user?.role)} account</span></span>
                        </div>
                        <nav className="grid grid-cols-3 gap-2 p-4" aria-label="More sections">
                            {more.map(([p, icon, t]) => (
                                <NavLink key={p} to={to(p)} end={!p} className={({ isActive }) => `flex flex-col items-center gap-1.5 rounded-2xl p-3 text-center text-xs font-semibold ${isActive ? 'bg-brand-50 text-brand-700' : 'bg-slate-50 text-slate-700'}`}>
                                    <Icon name={icon} className="h-5 w-5" />{t}
                                </NavLink>
                            ))}
                            <Link to="/" className="flex flex-col items-center gap-1.5 rounded-2xl bg-slate-50 p-3 text-center text-xs font-semibold text-slate-700"><Icon name="store" className="h-5 w-5" />Marketplace</Link>
                            <button onClick={signOut} className="flex flex-col items-center gap-1.5 rounded-2xl bg-red-50 p-3 text-center text-xs font-semibold text-red-700"><Icon name="logout" className="h-5 w-5" />Sign out</button>
                        </nav>
                    </div>
                </div>
            )}
            <div className="min-w-0 flex-1 pb-20 lg:pb-0">
                <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:h-16">
                    <div className="flex min-w-0 items-center gap-2.5">
                        <Link to={to('')} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-night-700 to-night-950 text-brand-300 ring-1 ring-brand-500/30 lg:hidden" aria-label="Portal home"><Icon name="smartphone" className="h-4 w-4" strokeWidth={2} /></Link>
                        <span className="truncate text-sm font-bold text-slate-900">{cfg.title} portal</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <Link to="/" className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 sm:block">View marketplace</Link>
                        <NotificationBell />
                    </div>
                </header>
                <main className="mx-auto max-w-6xl px-4 py-5 lg:py-6"><RouteFade><Outlet /></RouteFade></main>
            </div>

            {/* Phone bottom tab bar */}
            <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label={`${cfg.title} sections`}>
                {tabs.map(([p, icon, t]) => (
                    <NavLink key={p} to={to(p)} end={!p} className={({ isActive }) => `flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold ${isActive ? 'text-brand-700' : 'text-slate-500'}`}>
                        <Icon name={icon} className="h-5 w-5" />{t}
                    </NavLink>
                ))}
                <button onClick={() => setOpen(true)} className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold ${more.some(([p]) => p && loc.pathname.startsWith(to(p))) ? 'text-brand-700' : 'text-slate-500'}`} aria-haspopup="dialog">
                    <Icon name="menu" className="h-5 w-5" />More
                </button>
            </nav>
        </div>
    );
}
