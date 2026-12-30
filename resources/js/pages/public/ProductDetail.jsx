import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ProductViewer from '../../components/ProductViewer';
import Icon from '../../components/icons';
import { ProductCard, ShopSpotlight } from '../../components/cards';
import { HallmarkStrip } from '../../components/Hallmark';
import EnquiryModal from '../../components/EnquiryModal';
import OrderRequestModal from '../../components/OrderRequestModal';
import { Async, Badge, Button, Skeleton, StatusBadge, Stars, WhatsAppButton } from '../../components/ui';
import { useApi } from '../../lib/hooks';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import { date, money, time12 } from '../../lib/format';

export function ReviewList({ reviews }) {
    if (!reviews?.length) return <p className="text-sm text-slate-500">No reviews yet. Reviews can only be written after a completed purchase or repair.</p>;
    return (
        <ul className="divide-y divide-slate-100">
            {reviews.map((r) => (
                <li key={r.id} className="py-3 first:pt-0">
                    <div className="flex items-center justify-between gap-2"><Stars value={r.rating} /><span className="text-xs text-slate-400">{date(r.created_at)}</span></div>
                    {r.comment && <p className="mt-1 text-sm text-slate-700">{r.comment}</p>}
                    <p className="mt-0.5 text-xs text-slate-500">— {r.customer?.name} · Verified transaction</p>
                </li>
            ))}
        </ul>
    );
}

export function ShopInfo({ shop }) {
    return (
        <div className="space-y-2.5 text-sm text-slate-700">
            <p className="flex gap-2"><Icon name="pin" className="h-4 w-4 shrink-0 text-slate-400" />{shop.address}{shop.area && `, ${shop.area.name}`}</p>
            <p className="flex gap-2"><Icon name="clock" className="h-4 w-4 shrink-0 text-slate-400" />{time12(shop.opens_at)} – {time12(shop.closes_at)}{shop.open_days?.length ? ` · ${shop.open_days.map((d) => d[0].toUpperCase() + d.slice(1)).join(', ')}` : ''}{shop.is_open_now !== null && <Badge tone={shop.is_open_now ? 'green' : 'slate'}>{shop.is_open_now ? 'Open now' : 'Closed now'}</Badge>}</p>
            <p className="flex gap-2"><Icon name="phone" className="h-4 w-4 shrink-0 text-slate-400" /><a href={`tel:+91${shop.phone}`} className="font-semibold text-brand-700">+91 {shop.phone}</a></p>
            <p className="flex gap-2"><Icon name="truck" className="h-4 w-4 shrink-0 text-slate-400" />{[shop.pickup_available && 'Store pickup', shop.delivery_available && `Delivery${Number(shop.delivery_fee) ? ` from ${money(shop.delivery_fee)}` : ' (free)'}`].filter(Boolean).join(' · ')}</p>
            {shop.delivery_notes && <p className="pl-6 text-xs text-slate-500">{shop.delivery_notes}</p>}
            {shop.maps_link && <a href={shop.maps_link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 pl-6 font-semibold text-brand-700 hover:underline">Open in Google Maps →</a>}
        </div>
    );
}

const pct = (p) => Math.round((1 - p.discount_price / p.price) * 100);

/** Stock line: dot + status, plus how recently the shop confirmed it. */
function StockLine({ product }) {
    const map = { in_stock: ['bg-emerald-500', 'In stock'], on_order: ['bg-amber-500', 'Available on order'], out_of_stock: ['bg-slate-300', 'Out of stock'] };
    const [dot, text] = map[product.availability] || map.in_stock;
    const f = product.stock_freshness;
    return (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="inline-flex items-center gap-2 font-medium text-night-900"><span className="relative flex h-2 w-2">{product.availability === 'in_stock' && <span className={`absolute inset-0 animate-ping rounded-full ${dot} opacity-50`} />}<span className={`relative h-2 w-2 rounded-full ${dot}`} /></span>{text}</span>
            {product.stock_quantity > 0 && product.stock_quantity <= 5 && <span className="font-medium text-amber-700">Only {product.stock_quantity} left</span>}
            {f && <span className={`text-slate-500 ${f.level === 'stale' ? '!text-amber-700' : ''}`}>{f.label}</span>}
        </p>
    );
}

function PdpSkeleton() {
    return (
        <div className="grid gap-6 md:grid-cols-[1.1fr_1fr] md:gap-12">
            <Skeleton className="aspect-[4/3] rounded-[28px] md:aspect-square" />
            <div className="space-y-4 pt-2"><Skeleton className="h-3 w-24" /><Skeleton className="h-9 w-4/5" /><Skeleton className="h-9 w-1/3" /><Skeleton className="h-24 w-full rounded-3xl" /><Skeleton className="h-12 w-full rounded-full" /></div>
        </div>
    );
}

export default function ProductDetail() {
    const { slug } = useParams();
    const state = useApi(`/products/${slug}`);
    const { user } = useAuth();
    const navigate = useNavigate();
    const toast = useToast();
    const [modal, setModal] = useState(null);
    // Orders work as a guest (name + mobile number); enquiries need an account.
    const requireCustomer = (m) => (!user ? (m === 'order' ? setModal(m) : navigate(`/login?next=/products/${slug}`))
        : user.role !== 'customer' ? toast('Sign in with a customer account to place orders.', 'error') : setModal(m));

    return (
        <Async state={state} skeleton={<PdpSkeleton />}>
            {({ product, shop, whatsapp_link, reviews, related, same_product_other_shops: others }) => {
                const discounted = product.discount_price && Number(product.discount_price) < Number(product.price);
                const unavailable = product.availability === 'out_of_stock';
                const ways = [shop.pickup_available && 'Pickup', shop.delivery_available && 'Delivery'].filter(Boolean).join(' or ') || 'Ask the shop';
                const fee = shop.delivery_available ? (Number(shop.delivery_fee) ? `Delivery from ${money(shop.delivery_fee)}` : 'Free delivery') : 'Collect from the shop';
                const specs = [['Category', product.category?.name], product.brand && ['Brand', product.brand.name], product.colour && ['Colour', product.colour], ['SKU', product.sku]].filter((x) => x && x[1]);
                return (
                    <div className="pb-40 md:pb-0">
                        <nav className="mb-4 flex items-center gap-1.5 truncate text-[13px] text-slate-500" aria-label="Breadcrumb">
                            <Link to="/" className="hover:text-night-900">Home</Link><Icon name="chevron" className="h-3.5 w-3.5 text-slate-300" />
                            <Link to="/search" className="hover:text-night-900">Products</Link><Icon name="chevron" className="h-3.5 w-3.5 text-slate-300" />
                            <Link to={`/search?category=${product.category.slug}`} className="hover:text-night-900">{product.category.name}</Link>
                        </nav>

                        <div className="grid gap-6 md:grid-cols-[1.1fr_1fr] md:gap-12">
                            <div className="md:sticky md:top-20 md:self-start">
                                <ProductViewer product={product} />
                            </div>

                            <div className="md:pt-2">
                                <p className="eyebrow">{product.brand?.name || product.category.name}</p>
                                <h1 className="mt-2 text-[30px] font-semibold leading-[1.05] tracking-[-0.035em] text-night-900 sm:text-[40px]">{product.name}</h1>
                                {product.rating_count > 0 && <div className="mt-3"><Stars value={product.rating_avg} count={product.rating_count} /></div>}

                                <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                                    <span className="tabular text-[38px] font-semibold leading-none tracking-[-0.035em] text-night-900">{money(product.effective_price)}</span>
                                    {discounted && <>
                                        <span className="tabular text-lg text-slate-400 line-through">{money(product.price)}</span>
                                        <span className="rounded-md bg-night-900 px-1.5 py-0.5 text-xs font-semibold tabular text-brand-300">−{pct(product)}%</span>
                                        <span className="w-full text-sm font-medium text-emerald-700">You save {money(product.price - product.discount_price)}</span>
                                    </>}
                                </div>
                                <div className="mt-4"><StockLine product={product} /></div>
                                <HallmarkStrip className="mt-4" items={[['check', 'Verified shop'], product.stock_freshness?.level === 'fresh' && ['clock', 'Stock checked'], ['rupee', 'Pay on delivery']]} />

                                {/* Desktop actions */}
                                <div className="mt-7 hidden space-y-2.5 md:block">
                                    <Button size="lg" className="w-full !rounded-full !py-3.5" disabled={unavailable} onClick={() => requireCustomer('order')}><Icon name="bag" className="h-5 w-5 text-brand-300" />Request order</Button>
                                    <div className="grid grid-cols-2 gap-2.5">
                                        <Button size="lg" variant="secondary" className="!rounded-full !border-0 !bg-white shadow-[0_0_0_1px_rgb(42_40_37/0.12)] hover:!bg-slate-50" onClick={() => requireCustomer('enquiry')}><Icon name="message" className="h-5 w-5" />Ask a question</Button>
                                        <WhatsAppButton href={whatsapp_link} size="lg" className="!rounded-full">WhatsApp</WhatsAppButton>
                                    </div>
                                </div>

                                {/* Delivery + seller panel */}
                                <ul className="mt-6 divide-y divide-black/[0.06] overflow-hidden rounded-3xl bg-white text-sm shadow-[0_0_0_1px_rgb(42_40_37/0.06)]">
                                    <li className="flex items-center gap-3.5 p-4">
                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-paper text-brand-700"><Icon name="truck" className="h-5 w-5" /></span>
                                        <span className="min-w-0 flex-1"><b className="block font-medium text-night-900">{ways}</b><span className="text-slate-500">{fee}</span></span>
                                    </li>
                                    <li>
                                        <Link to={`/shops/${shop.slug}`} className="group flex items-center gap-3.5 p-4 transition-colors hover:bg-paper/60">
                                            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-night-900 text-sm font-semibold text-brand-300">{shop.logo_url ? <img src={shop.logo_url} alt="" className="h-full w-full object-cover" /> : shop.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
                                            <span className="min-w-0 flex-1"><span className="block text-xs text-slate-500">Sold by</span><b className="block truncate font-medium text-night-900">{shop.name}</b></span>
                                            {shop.is_open_now !== null && <span className="inline-flex items-center gap-1.5 text-xs text-slate-500"><span className={`h-1.5 w-1.5 rounded-full ${shop.is_open_now ? 'bg-emerald-500' : 'bg-slate-300'}`} />{shop.is_open_now ? 'Open' : 'Closed'}</span>}
                                            <Icon name="chevron" className="h-4 w-4 text-slate-400 transition-transform duration-200 group-hover:translate-x-0.5" />
                                        </Link>
                                    </li>
                                    <li className="flex items-center gap-3.5 p-4">
                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-paper text-brand-700"><Icon name="shield" className="h-5 w-5" /></span>
                                        <span className="min-w-0 flex-1 text-slate-600">The shop confirms price and stock first. <b className="font-medium text-night-900">You pay only on pickup or delivery.</b></span>
                                    </li>
                                </ul>

                                {product.compatible_models.length > 0 && (
                                    <div className="mt-6">
                                        <p className="mb-2.5 text-sm font-medium text-night-900">Fits</p>
                                        <div className="flex flex-wrap gap-1.5">{product.compatible_models.map((m) => <span key={m.id} className="rounded-full bg-white px-3 py-1 text-[13px] text-slate-700 shadow-[0_0_0_1px_rgb(42_40_37/0.1)]">{m.brand?.name} {m.name}</span>)}</div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Details: heading on the left, content on the right (editorial layout). */}
                        <section className="reveal mt-16 grid gap-6 border-t border-black/[0.07] pt-10 md:grid-cols-[1fr_2fr] md:gap-12">
                            <h2 className="text-[26px] font-semibold leading-tight tracking-[-0.025em] text-night-900">About this <span className="font-display italic font-normal">product</span></h2>
                            <div>
                                {product.description && <p className="max-w-[65ch] whitespace-pre-line text-[15px] leading-relaxed text-slate-700">{product.description}</p>}
                                <dl className="mt-6 grid max-w-xl grid-cols-2 gap-px overflow-hidden rounded-2xl bg-black/[0.06] text-sm">
                                    {specs.map(([k, v]) => <div key={k} className="bg-paper p-3.5"><dt className="text-xs text-slate-500">{k}</dt><dd className="mt-0.5 font-medium text-night-900">{v}</dd></div>)}
                                </dl>
                            </div>
                        </section>

                        {others.length > 0 && (
                            <section className="reveal mt-12 grid gap-6 border-t border-black/[0.07] pt-10 md:grid-cols-[1fr_2fr] md:gap-12">
                                <h2 className="text-[26px] font-semibold leading-tight tracking-[-0.025em] text-night-900">Compare <span className="font-display italic font-normal">{others.length} other shop{others.length > 1 ? 's' : ''}</span></h2>
                                <ul className="divide-y divide-black/[0.06] overflow-hidden rounded-3xl bg-white shadow-[0_0_0_1px_rgb(42_40_37/0.06)]">{others.map((o) => (
                                    <li key={o.id}><Link to={`/products/${o.slug}`} className="flex items-center justify-between gap-3 p-4 text-sm hover:bg-paper/60"><span className="font-medium text-night-900">{o.shop.name}</span><span className="flex items-center gap-3"><StatusBadge status={o.availability} /><b className="tabular font-semibold">{money(o.effective_price)}</b></span></Link></li>
                                ))}</ul>
                            </section>
                        )}

                        <section className="reveal mt-12 grid gap-6 border-t border-black/[0.07] pt-10 md:grid-cols-[1fr_2fr] md:gap-12">
                            <div>
                                <h2 className="text-[26px] font-semibold leading-tight tracking-[-0.025em] text-night-900">Reviews</h2>
                                {product.rating_count > 0 ? <div className="mt-3 flex items-end gap-3"><span className="text-5xl font-semibold tabular tracking-tight text-night-900">{Number(product.rating_avg).toFixed(1)}</span><span className="pb-1.5"><Stars value={product.rating_avg} /><span className="text-xs text-slate-500">{product.rating_count} verified</span></span></div>
                                    : <p className="mt-2 text-sm text-slate-500">Only customers who bought this can review it.</p>}
                            </div>
                            {reviews?.length > 0 && <div className="rounded-3xl bg-white p-5 shadow-[0_0_0_1px_rgb(42_40_37/0.06)]"><ReviewList reviews={reviews} /></div>}
                        </section>

                        <section className="mt-12 border-t border-black/[0.07] pt-10">
                            <ShopSpotlight shop={shop} />
                            <details className="reveal group mt-3 rounded-3xl bg-white shadow-[0_0_0_1px_rgb(42_40_37/0.06)] [&_summary::-webkit-details-marker]:hidden">
                                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 text-sm font-medium text-night-900">Shop address, hours and contact<Icon name="chevron" className="h-4 w-4 rotate-90 text-slate-400 transition-transform duration-200 group-open:-rotate-90" /></summary>
                                <div className="px-5 pb-5"><ShopInfo shop={shop} /></div>
                            </details>
                        </section>

                        {related.length > 0 && (
                            <section className="mt-14">
                                <div className="reveal mb-5"><p className="eyebrow mb-1.5">You may also like</p><h2 className="text-[26px] font-semibold leading-tight tracking-[-0.025em] text-night-900">Similar <span className="font-display italic font-normal">products</span></h2></div>
                                <div className="rail">{related.map((p) => <ProductCard key={p.id} product={p} className="w-[44%] sm:w-[30%] lg:w-[calc((100%-3.75rem)/6)]" />)}</div>
                            </section>
                        )}

                        {/* Phone action bar: price on the left, actions on the right. */}
                        <div className="fixed inset-x-0 bottom-16 z-20 border-t border-black/[0.06] bg-paper/85 px-4 py-3 backdrop-blur-xl backdrop-saturate-150 md:hidden">
                            <div className="flex items-center gap-2">
                                <div className="mr-auto min-w-0"><p className="tabular text-lg font-semibold leading-none text-night-900">{money(product.effective_price)}</p>{discounted && <p className="mt-0.5 text-xs text-emerald-700">−{pct(product)}% off</p>}</div>
                                <WhatsAppButton href={whatsapp_link} className="!rounded-full !p-3"><span className="sr-only">WhatsApp</span></WhatsAppButton>
                                <Button variant="secondary" className="!rounded-full !border-0 !bg-white !px-3.5 shadow-[0_0_0_1px_rgb(42_40_37/0.12)]" onClick={() => requireCustomer('enquiry')} aria-label="Ask a question"><Icon name="message" className="h-5 w-5" /></Button>
                                <Button className="!rounded-full !px-5" disabled={unavailable} onClick={() => requireCustomer('order')}>Request order</Button>
                            </div>
                        </div>
                        <EnquiryModal open={modal === 'enquiry'} onClose={() => setModal(null)} product={product} shop={shop} />
                        <OrderRequestModal open={modal === 'order'} onClose={() => setModal(null)} product={product} shop={shop} />
                    </div>
                );
            }}
        </Async>
    );
}
