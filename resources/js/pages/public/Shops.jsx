import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Icon from '../../components/icons';
import { ProductCard, ShopCard } from '../../components/cards';
import EnquiryModal from '../../components/EnquiryModal';
import { HallmarkStrip } from '../../components/Hallmark';
import { PageHero, PillSelect, ToggleChip } from '../../components/PageHero';
import { Async, Button, Empty, LoadMore, Skeleton, Stars, Tabs, WhatsAppButton } from '../../components/ui';
import { ReviewList, ShopInfo } from './ProductDetail';
import { useApi, useMeta, usePaged } from '../../lib/hooks';
import { useAuth } from '../../lib/auth';
import { money } from '../../lib/format';

function CardsSkeleton({ count = 6, tall }) {
    return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: count }, (_, i) => <Skeleton key={i} className={`${tall ? 'h-64' : 'h-56'} rounded-3xl`} />)}</div>;
}

export function Shops() {
    const meta = useMeta();
    const city = meta?.settings?.default_city || 'Bhatkal';
    const [params, setParams] = useSearchParams();
    const set = (k, v) => { const n = new URLSearchParams(params); v ? n.set(k, v) : n.delete(k); n.delete('page'); setParams(n); };
    const state = usePaged('/shops', Object.fromEntries([...params.entries()].filter(([k]) => k !== 'page')));
    return (
        <div>
            <PageHero eyebrow="Shops" title={<>Mobile shops <span className="font-display italic font-normal text-brand-300">in {city}</span></>}
                subtitle="Every shop here is approved by us. See opening hours, delivery and what they have in stock before you go."
                seal={{ ring: 'VERIFIED LOCAL SHOPS', sub: city.toUpperCase(), icon: 'store' }} />

            <div className="mt-5 flex flex-wrap items-center gap-2">
                <PillSelect label="Area" value={params.get('area_id') || ''} onChange={(e) => set('area_id', e.target.value)} placeholder="All areas" options={(meta?.areas || []).map((a) => ({ value: String(a.id), label: a.name }))} />
                <ToggleChip icon="truck" on={params.get('delivery') === '1'} onClick={() => set('delivery', params.get('delivery') === '1' ? '' : '1')}>Delivers</ToggleChip>
            </div>

            <div className="mt-6">
                <Async state={state} skeleton={<CardsSkeleton />}>
                    {(d) => d.data.length === 0 ? <Empty icon="store" title="No shops match">Try another area, or turn off the delivery filter.</Empty> : (
                        <><p className="mb-3 text-sm text-slate-500"><b className="tabular font-semibold text-night-900">{d.total}</b> shop{d.total === 1 ? '' : 's'}</p>
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{d.data.map((s) => <ShopCard key={s.id} shop={s} />)}</div><LoadMore state={state} noun="shops" /></>
                    )}
                </Async>
            </div>
        </div>
    );
}

export function ShopDetail() {
    const { slug } = useParams();
    const state = useApi(`/shops/${slug}`);
    const { user } = useAuth();
    const navigate = useNavigate();
    const [cat, setCat] = useState('');
    const [enquire, setEnquire] = useState(false);
    const shopId = state.data?.shop?.id;
    const products = usePaged(shopId ? '/products' : null, { shop_id: shopId, category: cat });

    return (
        <Async state={state} skeleton={<Skeleton className="h-64 rounded-[28px]" />}>
            {({ shop, whatsapp_link, categories, reviews }) => (
                <div>
                    <PageHero back="/shops" image={shop.photos?.[0]?.url} eyebrow={shop.area?.name}
                        title={<span className="flex items-center gap-4"><span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-night-900 text-lg font-semibold text-brand-300 ring-1 ring-brand-400/30 sm:h-16 sm:w-16">{shop.logo_url ? <img src={shop.logo_url} alt="" className="h-full w-full object-cover" /> : shop.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>{shop.name}</span>}
                        subtitle={shop.description}
                        seal={{ ring: 'VERIFIED SHOP', sub: (shop.area?.name || 'LOCAL').toUpperCase(), icon: 'check' }}>
                        <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/70">
                            {shop.is_open_now !== null && <span className="inline-flex items-center gap-1.5"><span className={`h-1.5 w-1.5 rounded-full ${shop.is_open_now ? 'bg-emerald-400' : 'bg-white/30'}`} />{shop.is_open_now ? 'Open now' : 'Closed now'}</span>}
                            {shop.rating_count > 0 && <Stars value={shop.rating_avg} count={shop.rating_count} size="h-3.5 w-3.5" />}
                            {shop.delivery_available && <span className="inline-flex items-center gap-1"><Icon name="truck" className="h-4 w-4 text-brand-300" />{Number(shop.delivery_fee) ? `Delivery from ${money(shop.delivery_fee)}` : 'Free delivery'}</span>}
                        </p>
                        <div className="mt-6 flex flex-wrap gap-2">
                            <WhatsAppButton href={whatsapp_link} className="!rounded-full">WhatsApp</WhatsAppButton>
                            <Button variant="secondary" className="!rounded-full !border-0 !bg-white/10 !text-white hover:!bg-white/15" onClick={() => (user?.role === 'customer' ? setEnquire(true) : navigate(`/login?next=/shops/${slug}`))}><Icon name="message" className="h-5 w-5" />Ask a question</Button>
                            {shop.phone && <Button as="a" href={`tel:+91${shop.phone}`} variant="secondary" className="!rounded-full !border-0 !bg-white/10 !text-white hover:!bg-white/15"><Icon name="phone" className="h-5 w-5" />Call</Button>}
                        </div>
                    </PageHero>

                    <HallmarkStrip className="mt-3" items={[['check', 'Verified shop'], shop.pickup_available && ['store', 'Shop pickup'], shop.delivery_available && ['truck', 'Delivery'], ['rupee', 'Pay when you get it']]} />

                    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
                        <div className="min-w-0">
                            <h2 className="text-title mb-4 font-semibold text-night-900">In <span className="font-display italic font-normal">stock</span></h2>
                            <Tabs value={cat} onChange={setCat} tabs={[['', 'All'], ...categories.map((c) => [c.slug, c.name])]} className="mb-5" />
                            <Async state={products} skeleton={<CardsSkeleton count={6} />}>
                                {(d) => d.data.length === 0 ? <Empty title="Nothing listed here yet">Message the shop on WhatsApp. They may still have it.</Empty> : (
                                    <><div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 xl:grid-cols-4">{d.data.map((p) => <ProductCard key={p.id} product={p} />)}</div><LoadMore state={products} noun="products" /></>
                                )}
                            </Async>
                        </div>
                        <aside className="space-y-3 lg:sticky stick-top lg:self-start">
                            <div className="rounded-3xl bg-white p-5 shadow-[0_0_0_1px_rgb(42_40_37/0.06)]"><p className="mb-4 font-semibold text-night-900">Address and hours</p><ShopInfo shop={shop} /></div>
                            <div className="rounded-3xl bg-white p-5 shadow-[0_0_0_1px_rgb(42_40_37/0.06)]"><p className="mb-3 font-semibold text-night-900">Reviews</p><ReviewList reviews={reviews} /></div>
                            <Link to="/support/new" className="block py-2 text-center text-xs text-slate-500 hover:text-night-900">Report a problem with this shop</Link>
                        </aside>
                    </div>
                    <EnquiryModal open={enquire} onClose={() => setEnquire(false)} shop={shop} />
                </div>
            )}
        </Async>
    );
}
