import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Icon from '../../components/icons';
import { TechnicianCard } from '../../components/cards';
import { HallmarkSeal, HallmarkStrip } from '../../components/Hallmark';
import { PageHero, PillSelect, SplitSection, ToggleChip } from '../../components/PageHero';
import { Async, Button, Empty, LoadMore, Skeleton, Stars, WhatsAppButton } from '../../components/ui';
import { ReviewList } from './ProductDetail';
import { useApi, useMeta, usePaged } from '../../lib/hooks';
import { useAuth } from '../../lib/auth';
import { time12 } from '../../lib/format';

const STEPS = [['Tell us what’s wrong', 'Pick the problem and your phone model.'], ['Get a written quote', 'Price, parts and warranty, in writing.'], ['Say yes, or don’t', 'Nothing starts until you approve.'], ['Pay after the repair', 'With a warranty on the work.']];

export function RepairsHome() {
    const meta = useMeta();
    const city = meta?.settings?.default_city || 'Bhatkal';
    const [params, setParams] = useSearchParams();
    const set = (k, v) => { const n = new URLSearchParams(params); v ? n.set(k, v) : n.delete(k); n.delete('page'); setParams(n); };
    const q = { repair_category: params.get('category'), brand_id: params.get('brand_id'), area_id: params.get('area_id'), pickup: params.get('pickup') };
    const state = usePaged('/technicians', q);

    return (
        <div>
            <PageHero eyebrow="Repairs" title={<>Phone repairs <span className="font-display italic font-normal text-brand-300">in {city}</span></>}
                subtitle="Compare local technicians, get a written quote and decide before any work starts."
                seal={{ ring: 'WRITTEN QUOTE · WARRANTY', sub: 'REPAIRS', icon: 'check' }}>
                <ol className="mt-7 grid grid-cols-2 gap-x-4 gap-y-5 border-t border-white/10 pt-6 sm:grid-cols-4">
                    {STEPS.map(([t, s], n) => (
                        <li key={t}>
                            <span className="font-display text-3xl italic leading-none text-brand-300">{n + 1}</span>
                            <p className="mt-1.5 text-sm font-medium text-white">{t}</p>
                            <p className="mt-0.5 text-xs leading-relaxed text-white/50">{s}</p>
                        </li>
                    ))}
                </ol>
            </PageHero>

            <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
                <button type="button" className={`chip ${!params.get('category') ? 'chip-active' : ''}`} onClick={() => set('category', '')}>All repairs</button>
                {meta?.repair_categories?.map((c) => <button type="button" key={c.id} className={`chip ${params.get('category') === c.slug ? 'chip-active' : ''}`} onClick={() => set('category', c.slug)}><Icon name={c.icon} className="h-4 w-4" />{c.name}</button>)}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
                <PillSelect label="Phone brand" value={params.get('brand_id') || ''} onChange={(e) => set('brand_id', e.target.value)} placeholder="Any brand" options={(meta?.brands || []).map((b) => ({ value: String(b.id), label: b.name }))} />
                <PillSelect label="Area" value={params.get('area_id') || ''} onChange={(e) => set('area_id', e.target.value)} placeholder="All areas" options={(meta?.areas || []).map((a) => ({ value: String(a.id), label: a.name }))} />
                <ToggleChip icon="truck" on={params.get('pickup') === '1'} onClick={() => set('pickup', params.get('pickup') === '1' ? '' : '1')}>Pickup &amp; drop</ToggleChip>
            </div>

            <div className="mt-6">
                <Async state={state} skeleton={<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-56 rounded-3xl" />)}</div>}>
                    {(d) => d.data.length === 0 ? (
                        <Empty icon="wrench" title="No technicians here yet"
                            action={<Button as={Link} to="/login?role=technician" variant="secondary" className="!rounded-full">Are you a technician? Join</Button>}>
                            Try another repair type or area. We’re adding repair shops in {city} now.
                        </Empty>
                    ) : (
                        <><p className="mb-3 text-sm text-slate-500"><b className="tabular font-semibold text-night-900">{d.total}</b> technician{d.total === 1 ? '' : 's'}</p>
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{d.data.map((t) => <TechnicianCard key={t.id} tech={t} />)}</div><LoadMore state={state} noun="technicians" /></>
                    )}
                </Async>
            </div>
        </div>
    );
}

export function TechnicianDetail() {
    const { slug } = useParams();
    const state = useApi(`/technicians/${slug}`);
    const { user } = useAuth();
    const navigate = useNavigate();
    return (
        <Async state={state} skeleton={<Skeleton className="h-64 rounded-[28px]" />}>
            {({ technician: t, whatsapp_link, reviews }) => {
                const request = () => navigate(user ? `/repairs/new?technician=${t.id}` : `/login?next=/repairs/new?technician=${t.id}`);
                const modes = ['Walk-in', t.pickup_available && 'Pickup & drop', t.onsite_available && 'At your place'].filter(Boolean);
                return (
                    <div className="pb-28 md:pb-0">
                        <PageHero back="/repairs" eyebrow={[t.shop_name, t.area?.name].filter(Boolean).join(' · ')}
                            title={<span className="flex items-center gap-4"><span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-night-900 text-brand-300 ring-1 ring-brand-400/30 sm:h-16 sm:w-16">{t.photo_url ? <img src={t.photo_url} alt="" className="h-full w-full object-cover" /> : <Icon name="wrench" />}</span>{t.name}</span>}
                            subtitle={t.bio}>
                            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/70">
                                <span>{t.experience_years}+ years</span>
                                {t.completed_repairs > 0 && <span className="tabular">{t.completed_repairs} repairs done here</span>}
                                {t.rating_count > 0 && <Stars value={t.rating_avg} count={t.rating_count} size="h-3.5 w-3.5" />}
                                {t.opens_at && <span className="inline-flex items-center gap-1"><Icon name="clock" className="h-4 w-4 text-brand-300" />{time12(t.opens_at)}–{time12(t.closes_at)}</span>}
                            </p>
                            <div className="mt-6 hidden flex-wrap gap-2 md:flex">
                                <Button className="!rounded-full !bg-brand-400 !px-5 !text-night-950 hover:!bg-brand-300" onClick={request}><Icon name="wrench" className="h-5 w-5" />Request a repair</Button>
                                <WhatsAppButton href={whatsapp_link} className="!rounded-full">WhatsApp</WhatsAppButton>
                            </div>
                        </PageHero>

                        <HallmarkStrip className="mt-3" items={[['check', 'Approved technician'], ['list', 'Written quote'], ['shield', `${t.default_warranty_days}-day warranty`]]} />

                        <SplitSection title={<>Repairs <span className="font-display italic font-normal">offered</span></>}>
                            <div className="flex flex-wrap gap-2">{t.repair_categories.map((c) => <Link key={c.id} to={`/repairs?category=${c.slug}`} className="chip">{c.name}</Link>)}</div>
                        </SplitSection>

                        <SplitSection title="Brands">
                            <div className="flex flex-wrap gap-1.5">{t.brands.map((b) => <span key={b.id} className="rounded-full bg-white px-3 py-1 text-[13px] text-slate-700 shadow-[0_0_0_1px_rgb(42_40_37/0.1)]">{b.name}</span>)}</div>
                            {t.supported_models_note && <p className="mt-3 max-w-[65ch] text-sm text-slate-600">{t.supported_models_note}</p>}
                        </SplitSection>

                        <SplitSection title={<>How they <span className="font-display italic font-normal">work</span></>}>
                            <dl className="grid max-w-xl grid-cols-2 gap-px overflow-hidden rounded-2xl bg-black/[0.06] text-sm">
                                {[['Service', modes.join(', ')], ['Areas', t.service_areas.map((a) => a.name).join(', ') || t.area?.name], ['Hours', t.opens_at ? `${time12(t.opens_at)} – ${time12(t.closes_at)}` : 'Ask'], ['Certificates', t.certifications || 'None listed']].map(([k, v]) => (
                                    <div key={k} className="bg-paper p-3.5"><dt className="text-xs text-slate-500">{k}</dt><dd className="mt-0.5 font-medium text-night-900">{v}</dd></div>
                                ))}
                            </dl>
                        </SplitSection>

                        <SplitSection title="Warranty" aside={<HallmarkSeal size={96} ring="WARRANTY" sub={`${t.default_warranty_days} DAYS`} icon="check" stamp={false} className="mt-4 -rotate-6" />}>
                            <p className="max-w-[65ch] text-[15px] leading-relaxed text-slate-700"><b className="font-semibold text-night-900">{t.default_warranty_days} days</b> as standard. {t.warranty_terms}</p>
                            <p className="mt-2 text-sm text-slate-500">Each quote states the exact warranty and whether parts are original or compatible.</p>
                        </SplitSection>

                        <SplitSection title="Reviews">
                            <ReviewList reviews={reviews} />
                            <Link to="/support/new" className="mt-6 inline-block text-xs text-slate-500 hover:text-night-900">Report a problem with this technician</Link>
                        </SplitSection>

                        <div className="fixed inset-x-0 bottom-16 z-20 border-t border-black/[0.06] bg-paper/85 px-4 py-3 backdrop-blur-xl backdrop-saturate-150 md:hidden">
                            <div className="flex gap-2">
                                <WhatsAppButton href={whatsapp_link} className="!rounded-full !p-3"><span className="sr-only">WhatsApp</span></WhatsAppButton>
                                <Button className="flex-1 !rounded-full" onClick={request}>Request a repair</Button>
                            </div>
                        </div>
                    </div>
                );
            }}
        </Async>
    );
}
