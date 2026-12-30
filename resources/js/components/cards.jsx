import { Link } from 'react-router-dom';
import Icon from './icons';
import { HallmarkSeal } from './Hallmark';
import { Badge, StatusBadge, Stars } from './ui';
import { money, time12 } from '../lib/format';

const CAT_ICON = { smartphones: 'smartphone', chargers: 'plug', earphones: 'earbuds', headphones: 'headphones', 'mobile-covers': 'case', 'screen-protectors': 'shield', 'power-banks': 'battery', smartwatches: 'watch', cables: 'cable' };

const TINTS = ['text-brand-600', 'text-night-600', 'text-brand-700'];

export function ProductImage({ product, className = 'aspect-square' }) {
    const url = product.primary_image?.url || product.images?.[0]?.url;
    if (url) return <img src={url} alt={product.name} loading="lazy" className={`${className} w-full object-contain mix-blend-multiply`} />;
    const tint = TINTS[(product.category_id || product.id || 0) % TINTS.length];
    return (
        <div className={`${className} photo-tile flex w-full items-center justify-center ${tint}`} aria-hidden="true">
            <Icon name={CAT_ICON[product.category?.slug] || 'box'} className="h-1/3 w-1/3 opacity-80" strokeWidth={1.1} />
        </div>
    );
}

export function Freshness({ freshness }) {
    if (!freshness) return null;
    const tone = { fresh: 'text-emerald-700', recent: 'text-slate-500', stale: 'text-amber-700', unknown: 'text-slate-400' }[freshness.level];
    return <span className={`inline-flex items-center gap-1 text-xs ${tone}`}><Icon name="clock" className="h-3.5 w-3.5" />{freshness.label}</span>;
}

/** Short stock line for cards: a coloured dot and two words. The full "confirmed N hours ago" lives on the product page. */
function StockDot({ product }) {
    const map = { in_stock: ['bg-emerald-500', 'In stock'], on_order: ['bg-amber-500', 'On order'], out_of_stock: ['bg-slate-300', 'Out of stock'] };
    const [dot, text] = map[product.availability] || map.in_stock;
    const stale = product.availability === 'in_stock' && product.stock_freshness?.level === 'stale';
    return <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500"><span className={`h-1.5 w-1.5 rounded-full ${stale ? 'bg-amber-500' : dot}`} />{stale ? 'Check stock' : text}</span>;
}

export function ProductCard({ product, className = '' }) {
    const discounted = product.discount_price && Number(product.discount_price) < Number(product.price);
    const off = discounted ? Math.round((1 - product.discount_price / product.price) * 100) : 0;
    return (
        <Link to={`/products/${product.slug}`} className={`reveal pressable group flex flex-col ${className}`}>
            <div className="photo-tile relative overflow-hidden rounded-[22px] shadow-[inset_0_0_0_1px_rgb(42_40_37/0.05)]">
                <ProductImage product={product} className="zoom-on-hover aspect-square p-[12%]" />
                {off > 0 && <span className="absolute left-2.5 top-2.5 rounded-md bg-night-900 px-1.5 py-0.5 text-[11px] font-semibold tabular text-brand-300">−{off}%</span>}
                {product.availability === 'out_of_stock' && <span className="absolute inset-x-2.5 bottom-2.5 rounded-lg bg-white/85 py-1 text-center text-[11px] font-semibold text-slate-600 backdrop-blur">Out of stock</span>}
            </div>
            <div className="flex flex-1 flex-col px-1 pt-2.5">
                <p className="line-clamp-2 text-[13.5px] font-medium leading-snug text-slate-800 transition-colors group-hover:text-night-900 sm:text-sm">{product.name}</p>
                <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="tabular text-[15px] font-semibold text-night-900">{money(product.effective_price)}</span>
                    {discounted && <span className="tabular text-xs text-slate-400 line-through">{money(product.price)}</span>}
                </div>
                <div className="mt-1"><StockDot product={product} /></div>
            </div>
        </Link>
    );
}

export function ShopCard({ shop }) {
    return (
        <Link to={`/shops/${shop.slug}`} className="card lift pressable flex gap-3 p-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-night-900 text-lg font-semibold text-brand-300">
                {shop.logo_url ? <img src={shop.logo_url} alt="" className="h-full w-full object-cover" /> : shop.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}
            </div>
            <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                    <p className="truncate font-bold text-slate-900">{shop.name}</p>
                    {shop.is_open_now !== null && <Badge tone={shop.is_open_now ? 'green' : 'slate'}>{shop.is_open_now ? 'Open' : 'Closed'}</Badge>}
                </div>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500"><Icon name="pin" className="h-3.5 w-3.5" />{shop.area?.name}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                    <Stars value={shop.rating_avg} count={shop.rating_count} size="h-3.5 w-3.5" />
                    {shop.delivery_available && <span className="inline-flex items-center gap-1"><Icon name="truck" className="h-3.5 w-3.5" />Delivery</span>}
                    {shop.products_count !== undefined && <span>{shop.products_count} products</span>}
                </div>
            </div>
        </Link>
    );
}

export function TechnicianCard({ tech }) {
    return (
        <Link to={`/technicians/${tech.slug}`} className="card lift pressable flex flex-col gap-3 p-4">
            <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-night-900 text-brand-300">
                    {tech.photo_url ? <img src={tech.photo_url} alt="" className="h-full w-full rounded-2xl object-cover" /> : <Icon name="wrench" />}
                </div>
                <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900">{tech.name}</p>
                    <p className="text-xs text-slate-500">{tech.experience_years}+ yrs · {tech.area?.name}</p>
                </div>
            </div>
            <Stars value={tech.rating_avg} count={tech.rating_count} size="h-3.5 w-3.5" />
            <div className="flex flex-wrap gap-1.5">
                {(tech.repair_categories || []).slice(0, 3).map((c) => <Badge key={c.id}>{c.name}</Badge>)}
                {(tech.repair_categories || []).length > 3 && <Badge>+{tech.repair_categories.length - 3}</Badge>}
            </div>
            <div className="mt-auto flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
                {tech.pickup_available && <span className="inline-flex items-center gap-1"><Icon name="truck" className="h-3.5 w-3.5" />Pickup & drop</span>}
                <span className="inline-flex items-center gap-1"><Icon name="shield" className="h-3.5 w-3.5" />{tech.default_warranty_days}-day warranty</span>
                {tech.opens_at && <span className="inline-flex items-center gap-1"><Icon name="clock" className="h-3.5 w-3.5" />{time12(tech.opens_at)}–{time12(tech.closes_at)}</span>}
            </div>
        </Link>
    );
}

/** With a single shop on the platform a "Featured shops" grid of one looks empty: show it as a spotlight. */
export function ShopSpotlight({ shop }) {
    return (
        <Link to={`/shops/${shop.slug}`} className="reveal pressable surface-night grain group relative grid overflow-hidden rounded-[28px] p-6 text-white sm:grid-cols-[1fr_auto] sm:items-center sm:gap-8 sm:p-8">
            <div className="flex items-center gap-4">
                <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white/5 text-xl font-semibold text-brand-300 ring-1 ring-brand-400/30">
                    {shop.logo_url ? <img src={shop.logo_url} alt="" className="h-full w-full object-cover" /> : shop.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}
                </span>
                <div className="min-w-0">
                    <p className="eyebrow text-brand-300/90">Shop spotlight</p>
                    <p className="mt-1 text-2xl font-semibold tracking-tight">{shop.name}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/60">
                        <span className="inline-flex items-center gap-1"><Icon name="pin" className="h-3.5 w-3.5" />{shop.area?.name}</span>
                        {shop.is_open_now !== null && <span className="inline-flex items-center gap-1.5"><span className={`h-1.5 w-1.5 rounded-full ${shop.is_open_now ? 'bg-emerald-400' : 'bg-white/30'}`} />{shop.is_open_now ? 'Open now' : 'Closed now'}</span>}
                        {shop.delivery_available && <span className="inline-flex items-center gap-1"><Icon name="truck" className="h-3.5 w-3.5" />Delivers</span>}
                    </p>
                </div>
            </div>
            <div className="mt-5 flex items-center gap-6 sm:mt-0">
                <HallmarkSeal size={76} ring="VERIFIED SHOP" sub={(shop.area?.name || 'LOCAL').toUpperCase()} icon="check" stamp={false} className="hidden -rotate-6 md:block" />
                {shop.products_count !== undefined && <p><span className="block text-3xl font-semibold tabular text-brand-200">{shop.products_count}</span><span className="text-xs text-white/50">products listed</span></p>}
                <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-brand-400 px-4 py-2.5 text-sm font-semibold text-night-950 transition-colors group-hover:bg-brand-300">Visit shop<Icon name="arrow-right" className="h-4 w-4" /></span>
            </div>
        </Link>
    );
}
