import { useState } from 'react';
import { Link } from 'react-router-dom';
import { inApp } from '../../lib/platform';
import { BASE } from '../../lib/api';
import Icon from '../../components/icons';
import SearchBar from '../../components/SearchBar';
import { HallmarkSeal } from '../../components/Hallmark';
import { ProductCard, ShopCard, ShopSpotlight, TechnicianCard } from '../../components/cards';
import { Async, Skeleton } from '../../components/ui';
import { useApi, useMeta } from '../../lib/hooks';

const AREA_KEY = 'bmh_area';
const readArea = () => { try { return localStorage.getItem(AREA_KEY) || ''; } catch { return ''; } };
const QUICK = ['iPhone 16 cover', 'Fast charger', 'Tempered glass', 'Earbuds', 'Power bank'];

function Section({ eyebrow, title, to, cta = 'See all', children, className = 'mt-14' }) {
    return (
        <section className={className}>
            <div className="reveal mb-5 flex items-end justify-between gap-4">
                <div>
                    {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
                    <h2 className="text-title font-semibold text-night-900">{title}</h2>
                </div>
                {to && <Link to={to} className="group inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full px-3.5 text-sm font-medium text-slate-700 ring-1 ring-slate-300/80 transition-colors hover:bg-night-900 hover:text-brand-200 hover:ring-night-900">{cta}<Icon name="chevron" className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" /></Link>}
            </div>
            {children}
        </section>
    );
}

function GridSkeleton() {
    return <div className="mt-14 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">{Array.from({ length: 10 }, (_, i) => <div key={i}><Skeleton className="aspect-square rounded-[22px]" /><Skeleton className="mt-3 h-3.5 w-4/5" /><Skeleton className="mt-2 h-3.5 w-1/3" /></div>)}</div>;
}

export default function Home() {
    const meta = useMeta();
    const [area, setArea] = useState(readArea);
    const home = useApi('/home', { area_id: area });
    const changeArea = (v) => { setArea(v); try { localStorage.setItem(AREA_KEY, v); } catch { /* ignore */ } };
    const city = meta?.settings?.default_city || 'Bhatkal';

    return (
        <div className="pb-6">
            {/* Bento: one large hero tile, two side tiles. */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-[1.75fr_1fr] lg:grid-rows-2">
                <section className="surface-night grain specular relative overflow-clip rounded-[28px] px-5 pb-6 pt-5 text-white col-span-2 sm:px-9 sm:pb-9 sm:pt-7 lg:col-span-1 lg:row-span-2">
                    <div className="absolute inset-0 opacity-[0.06] [background-image:linear-gradient(rgb(212_173_78)_1px,transparent_1px),linear-gradient(90deg,rgb(212_173_78)_1px,transparent_1px)] [background-size:32px_32px] [mask-image:radial-gradient(60%_70%_at_85%_0%,#000,transparent)]" aria-hidden="true" />
                    <span className="seal-turn absolute right-7 top-7 hidden sm:block"><HallmarkSeal size={132} ring="VERIFIED LOCAL SHOPS" sub={city.toUpperCase()} icon="store" /></span>
                    <div className="hero-parallax relative">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] py-1 pl-2.5 pr-1 ring-1 ring-white/10">
                                <Icon name="pin" className="h-3.5 w-3.5 text-brand-300" />
                                <label htmlFor="city" className="sr-only">City</label>
                                <select id="city" className="cursor-pointer rounded-full border-0 bg-transparent py-0 pl-0 pr-7 text-sm font-medium text-white focus:ring-0" defaultValue={city}>
                                    {(meta?.cities || [city]).map((c) => <option key={c} className="text-slate-900">{c}</option>)}
                                </select>
                            </span>
                            <label htmlFor="area" className="sr-only">Area</label>
                            <select id="area" value={area} onChange={(e) => changeArea(e.target.value)} className="cursor-pointer rounded-full border-0 bg-white/[0.07] py-1 pl-3 pr-8 text-sm font-medium text-white ring-1 ring-white/10 focus:ring-2 focus:ring-brand-400/60">
                                <option value="" className="text-slate-900">All areas</option>
                                {meta?.areas?.map((a) => <option key={a.id} value={a.id} className="text-slate-900">{a.name}</option>)}
                            </select>
                        </div>
                        <h1 className="anim-enter text-display mt-8 max-w-xl font-semibold sm:mt-12">
                            Phones, covers <span className="text-white/40">&amp;</span> repairs<br />
                            <span className="font-display italic text-brand-300 [letter-spacing:-0.02em]">from shops in {city}</span>
                        </h1>
                        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/60">See what local shops have in stock, order it, and pay when you collect it or it reaches your door.</p>
                        <div className="mt-6 max-w-xl"><SearchBar large /></div>
                        <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
                            {QUICK.map((q) => <Link key={q} to={`/search?q=${encodeURIComponent(q)}`} className="pressable inline-flex min-h-10 shrink-0 items-center rounded-full bg-white/[0.06] px-3.5 text-[13px] text-white/75 ring-1 ring-white/10 hover:bg-white/[0.12] hover:text-white">{q}</Link>)}
                        </div>
                    </div>
                </section>

                <Link to="/repairs" className="pressable lift group relative flex min-h-36 flex-col justify-between overflow-hidden rounded-3xl bg-brand-100 p-4 text-night-900 sm:min-h-40 sm:rounded-[28px] sm:p-6">
                    <Icon name="wrench" className="absolute -bottom-6 -right-4 h-28 w-28 sm:h-40 sm:w-40 text-brand-300/60 transition-transform duration-500 [transition-timing-function:var(--ease-out)] group-hover:-rotate-12" strokeWidth={1} />
                    <p className="eyebrow relative text-brand-800">Repairs</p>
                    <div className="relative">
                        <p className="max-w-[15rem] text-lg font-semibold leading-tight tracking-tight sm:text-2xl">Screen cracked? <span className="font-display italic">Battery weak?</span></p>
                        <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-800 sm:text-sm"><span className="sm:hidden">Compare prices</span><span className="hidden sm:inline">Compare repair prices from local technicians</span><Icon name="arrow-right" className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" /></p>
                    </div>
                </Link>

                {!inApp() ? (
                    <Link to="/app" className="pressable lift group relative flex min-h-36 items-end overflow-hidden rounded-3xl bg-white p-4 shadow-[0_0_0_1px_rgb(42_40_37/0.06)] sm:min-h-40 sm:rounded-[28px] sm:p-6">
                        <img src={`${BASE}/icons/icon-192.png`} alt="" className="absolute right-4 top-4 hidden h-11 w-11 rounded-xl sm:block sm:right-6 sm:top-6 sm:h-14 sm:w-14 sm:rounded-2xl shadow-lg shadow-brand-900/20 transition-transform duration-300 [transition-timing-function:var(--ease-out)] group-hover:-translate-y-1" />
                        <div>
                            <p className="eyebrow">Free download</p>
                            <p className="mt-1.5 text-lg font-semibold leading-tight tracking-tight text-night-900 sm:text-2xl">Get our <span className="font-display italic">Android app</span></p>
                            <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-slate-600 sm:text-sm">Track orders from your home screen<Icon name="download" className="h-4 w-4 transition-transform duration-200 group-hover:translate-y-0.5" /></p>
                        </div>
                    </Link>
                ) : (
                    <Link to="/track" className="pressable lift group flex min-h-36 items-end rounded-3xl bg-white p-4 sm:min-h-40 sm:rounded-[28px] sm:p-6 shadow-[0_0_0_1px_rgb(42_40_37/0.06)]">
                        <div><p className="eyebrow">Orders</p><p className="mt-1.5 text-2xl font-semibold tracking-tight text-night-900">Track your order</p></div>
                    </Link>
                )}
            </div>

            {/* Trust band, punched like a gold hallmark. */}
            <ul className="hallmark-strip pbr-gold sheen reveal-soft mt-3 grid w-full grid-cols-3 sm:grid-cols-[auto_1fr_1fr_1fr]">
                <li className="hallmark-strip-mark !hidden justify-center !px-4 sm:!flex" aria-hidden="true"><svg viewBox="0 0 24 24" className="h-4 w-4"><path d="M12 3 21 19H3z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" /></svg></li>
                {[['store', 'Shop stock', 'Updated by each shop'], ['rupee', 'Pay later', 'When you collect or receive it'], ['truck', 'Delivery', `Or pick up in ${city}`]].map(([ic, t, sub]) => (
                    <li key={t} className="!flex-col !items-center !gap-1 !py-2.5 text-center sm:!flex-row sm:!justify-center sm:!gap-2.5 sm:text-left">
                        <Icon name={ic} className="h-4 w-4 shrink-0 text-brand-700" />
                        <span><span className="block leading-tight">{t}</span><span className="hidden text-[11px] font-normal normal-case tracking-normal text-brand-800/70 sm:block">{sub}</span></span>
                    </li>
                ))}
            </ul>

            <Section title="Shop by category" className="mt-12">
                <div className="stagger no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
                    {meta?.categories?.map((c) => (
                        <Link key={c.id} to={`/search?category=${c.slug}`} className="pressable group flex shrink-0 items-center gap-2.5 rounded-full bg-white py-1.5 pl-1.5 pr-4 shadow-[0_0_0_1px_rgb(42_40_37/0.07)] hover:bg-night-900 hover:text-white">
                            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-paper text-brand-700 transition-colors duration-200 group-hover:bg-white/10 group-hover:text-brand-300"><Icon name={c.icon} className="h-[18px] w-[18px]" /></span>
                            <span className="text-sm font-medium">{c.name}</span>
                        </Link>
                    ))}
                </div>
            </Section>

            <Async state={home} skeleton={<GridSkeleton />}>
                {(d) => (
                    <>
                        {d.popular_accessories.length > 0 && (
                            <Section eyebrow="Most wanted" title={<>Popular <span className="font-display italic font-normal">accessories</span></>} to="/search?availability=available">
                                <div className="rail stagger">{d.popular_accessories.map((p) => <ProductCard key={p.id} product={p} className="w-[44%] sm:w-[30%] lg:w-[calc((100%-3rem)/5)]" />)}</div>
                            </Section>
                        )}

                        {d.featured_shops.length === 1 && <section className="mt-14"><ShopSpotlight shop={d.featured_shops[0]} /></section>}
                        {d.featured_shops.length > 1 && <Section title="Featured shops" to="/shops"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{d.featured_shops.map((s) => <ShopCard key={s.id} shop={s} />)}</div></Section>}

                        {d.recent_products.length > 0 && (
                            <Section title={<>Just <span className="font-display italic font-normal">added</span></>} to="/search?sort=newest">
                                <div className="stagger grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 lg:grid-cols-4">{d.recent_products.map((p) => <ProductCard key={p.id} product={p} />)}</div>
                            </Section>
                        )}

                        <Section title={<>Phone <span className="font-display italic font-normal">repairs</span></>} to="/repairs" cta="All repairs">
                            <div className="reveal grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                                {d.repair_categories.map((c) => (
                                    <Link key={c.id} to={`/repairs?category=${c.slug}`} className="pressable group flex items-center gap-3 rounded-2xl bg-white p-3 shadow-[0_0_0_1px_rgb(42_40_37/0.06)] hover:shadow-[0_0_0_1px_rgb(196_154_53/0.6)]">
                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-paper text-brand-700 transition-colors group-hover:bg-night-900 group-hover:text-brand-300"><Icon name={c.icon} className="h-5 w-5" /></span>
                                        <span className="min-w-0 text-[13px] font-medium leading-tight text-slate-800">{c.name}{c.technicians_count > 0 && <span className="mt-0.5 block text-xs font-normal text-slate-500">{c.technicians_count} technician{c.technicians_count === 1 ? '' : 's'}</span>}</span>
                                    </Link>
                                ))}
                            </div>
                        </Section>

                        {d.top_technicians.length > 0 && <Section title="Top-rated technicians" to="/repairs"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{d.top_technicians.map((t) => <TechnicianCard key={t.id} tech={t} />)}</div></Section>}
                    </>
                )}
            </Async>
        </div>
    );
}
