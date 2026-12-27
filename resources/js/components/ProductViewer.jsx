import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './icons';
import { ProductImage } from './cards';

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const finePointer = () => typeof window !== 'undefined' && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;

/**
 * Product photo viewer with depth:
 *  - 3D tilt: the photo leans toward the pointer (or finger while held) with a soft gold-tinted glare.
 *    Smoothed with a spring-like lerp so it has momentum instead of snapping. Decorative: off for reduced motion.
 *  - 360° spin: with 4+ photos taken around the product, drag sideways to turn it (frames cycle with the drag).
 *  - Swipe / arrows / thumbnails between photos, and a full-screen view with tap-to-zoom.
 */
export default function ProductViewer({ product }) {
    const images = product.images || [];
    const can360 = images.length >= 4;
    const [index, setIndex] = useState(0);
    const [spin, setSpin] = useState(false);
    const [zoomOpen, setZoomOpen] = useState(false);
    const [hint, setHint] = useState(true);
    const stage = useRef(null);
    const card = useRef(null);
    const glare = useRef(null);
    const target = useRef({ rx: 0, ry: 0, gx: 50, gy: 50 });
    const current = useRef({ rx: 0, ry: 0, gx: 50, gy: 50 });
    const raf = useRef(0);
    const drag = useRef(null);

    // Preload so the 360° spin never flashes blank frames.
    useEffect(() => { images.forEach((im) => { const i = new Image(); i.src = im.url; }); }, [images]);

    const tick = useCallback(() => {
        const c = current.current; const t = target.current;
        // Exponential smoothing (~spring with no overshoot): feels physical, settles quickly.
        c.rx += (t.rx - c.rx) * 0.14; c.ry += (t.ry - c.ry) * 0.14; c.gx += (t.gx - c.gx) * 0.14; c.gy += (t.gy - c.gy) * 0.14;
        if (card.current) card.current.style.transform = `rotateX(${c.rx.toFixed(2)}deg) rotateY(${c.ry.toFixed(2)}deg)`;
        if (glare.current) {
            glare.current.style.opacity = String(Math.min(1, (Math.abs(c.rx) + Math.abs(c.ry)) / 10));
            glare.current.style.background = `radial-gradient(circle at ${c.gx}% ${c.gy}%, rgb(255 244 214 / 0.45), transparent 55%)`;
        }
        const moving = Math.abs(t.rx - c.rx) > 0.02 || Math.abs(t.ry - c.ry) > 0.02;
        raf.current = moving ? requestAnimationFrame(tick) : 0;
    }, []);
    const kick = () => { if (!raf.current) raf.current = requestAnimationFrame(tick); };
    useEffect(() => () => cancelAnimationFrame(raf.current), []);

    const tiltTo = (clientX, clientY) => {
        if (reducedMotion() || spin) return;
        const r = stage.current.getBoundingClientRect();
        const px = (clientX - r.left) / r.width; const py = (clientY - r.top) / r.height;
        target.current = { rx: (0.5 - py) * 12, ry: (px - 0.5) * 14, gx: px * 100, gy: py * 100 };
        kick();
    };
    const resetTilt = () => { target.current = { rx: 0, ry: 0, gx: 50, gy: 50 }; kick(); };

    const go = (i) => setIndex((i + images.length) % Math.max(images.length, 1));

    const onPointerDown = (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        if (drag.current) return; // ignore a second finger
        drag.current = { x: e.clientX, y: e.clientY, start: index, t: Date.now(), moved: false };
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setHint(false);
    };
    const onPointerMove = (e) => {
        const d = drag.current;
        if (!d) { if (finePointer()) tiltTo(e.clientX, e.clientY); return; }
        const dx = e.clientX - d.x;
        if (Math.abs(dx) > 4) d.moved = true;
        if (spin && can360) {
            // Full turn across ~1.5 widths of the stage.
            const per = stage.current.offsetWidth * 1.5 / images.length;
            setIndex(((d.start - Math.round(dx / per)) % images.length + images.length) % images.length);
        } else {
            tiltTo(e.clientX, e.clientY);
        }
    };
    const onPointerUp = (e) => {
        const d = drag.current; drag.current = null;
        if (!finePointer()) resetTilt();
        if (!d || spin) return;
        const dx = e.clientX - d.x; const v = Math.abs(dx) / Math.max(1, Date.now() - d.t);
        // A quick flick is enough to change photo; no need to drag far.
        if (images.length > 1 && (Math.abs(dx) > 60 || (v > 0.4 && Math.abs(dx) > 20))) go(index + (dx < 0 ? 1 : -1));
        else if (!d.moved) setZoomOpen(true);
    };

    const current_ = images[index];

    return (
        <div>
            <div ref={stage} className="relative select-none [perspective:1000px]" style={{ touchAction: spin ? 'none' : 'pan-y' }}
                onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => { drag.current = null; resetTilt(); }}
                onPointerLeave={() => { if (!drag.current) resetTilt(); }}>
                <div ref={card} className="photo-tile relative overflow-hidden rounded-[28px] shadow-[inset_0_0_0_1px_rgb(42_40_37/0.05)] will-change-transform [transform-style:preserve-3d]">
                    {current_ ? (
                        <img key={spin ? 'spin' : current_.id} src={current_.url} alt={product.name} draggable={false}
                            className={`aspect-[4/3] max-h-[46vh] w-full object-contain p-[8%] mix-blend-multiply md:aspect-square md:max-h-none ${spin ? '' : 'anim-fade'}`} />
                    ) : (
                        <ProductImage product={product} className="aspect-[4/3] max-h-[46vh] md:aspect-square md:max-h-none" />
                    )}
                    <div ref={glare} className="pointer-events-none absolute inset-0 opacity-0 mix-blend-soft-light" aria-hidden="true" />
                    {/* Soft floor shadow sells the depth. */}
                    <div className="pointer-events-none absolute inset-x-8 bottom-2 h-6 rounded-[50%] bg-black/10 blur-xl" aria-hidden="true" />
                </div>

                {/* Controls */}
                <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between">
                    {can360 ? (
                        <button type="button" onClick={() => { setSpin((s) => !s); resetTilt(); setHint(true); }} onPointerDown={(e) => e.stopPropagation()}
                            className={`pressable pointer-events-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold shadow-sm ring-1 ${spin ? 'bg-night-900 text-brand-300 ring-brand-500/40' : 'bg-white/90 text-slate-800 ring-slate-200 backdrop-blur'}`} aria-pressed={spin}>
                            <Icon name="refresh" className="h-3.5 w-3.5" />360°
                        </button>
                    ) : <span />}
                    <button type="button" onClick={() => setZoomOpen(true)} onPointerDown={(e) => e.stopPropagation()} className="pressable pointer-events-auto rounded-full bg-white/90 p-2 text-slate-700 shadow-sm ring-1 ring-slate-200 backdrop-blur" aria-label="View full screen">
                        <Icon name="search" className="h-4 w-4" />
                    </button>
                </div>
                {images.length > 1 && !spin && (
                    <>
                        <button type="button" onClick={() => go(index - 1)} onPointerDown={(e) => e.stopPropagation()} className="pressable absolute left-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/90 p-2 shadow-sm ring-1 ring-slate-200 md:block" aria-label="Previous photo"><Icon name="back" className="h-4 w-4" /></button>
                        <button type="button" onClick={() => go(index + 1)} onPointerDown={(e) => e.stopPropagation()} className="pressable absolute right-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/90 p-2 shadow-sm ring-1 ring-slate-200 md:block" aria-label="Next photo"><Icon name="chevron" className="h-4 w-4" /></button>
                        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5 md:hidden" aria-hidden="true">
                            {images.map((im, i) => <span key={im.id} className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ${i === index ? 'w-5 bg-night-900' : 'w-1.5 bg-slate-300'}`} />)}
                        </div>
                    </>
                )}
                {spin && hint && (
                    <div className="anim-fade pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
                        <span className="inline-flex items-center gap-2 rounded-full bg-night-900/85 px-3 py-1.5 text-xs font-semibold text-brand-200 backdrop-blur"><Icon name="refresh" className="h-3.5 w-3.5" />Drag sideways to turn</span>
                    </div>
                )}
            </div>

            {images.length > 1 && (
                <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto p-0.5">
                    {images.map((im, i) => (
                        <button key={im.id} type="button" onClick={() => { setIndex(i); setSpin(false); }} aria-label={`Photo ${i + 1}`} aria-current={i === index}
                            className={`pressable h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-white ring-2 ring-offset-1 ${i === index ? 'ring-brand-500' : 'ring-transparent opacity-70 hover:opacity-100'}`}>
                            <img src={im.url} alt="" className="h-full w-full object-cover" draggable={false} />
                        </button>
                    ))}
                </div>
            )}

            {zoomOpen && <Lightbox images={images} product={product} index={index} onIndex={setIndex} onClose={() => setZoomOpen(false)} />}
        </div>
    );
}

/** Full-screen photo view. Tap to zoom 2.2× at the tapped point; drag to pan while zoomed; Esc / ✕ to close. */
function Lightbox({ images, product, index, onIndex, onClose }) {
    const [zoom, setZoom] = useState(false);
    const [origin, setOrigin] = useState('50% 50%');
    const [closing, setClosing] = useState(false);
    const close = useCallback(() => { setClosing(true); setTimeout(onClose, 160); }, [onClose]);
    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') close();
            if (e.key === 'ArrowRight' && images.length > 1) { setZoom(false); onIndex((index + 1) % images.length); }
            if (e.key === 'ArrowLeft' && images.length > 1) { setZoom(false); onIndex((index - 1 + images.length) % images.length); }
        };
        document.addEventListener('keydown', onKey);
        document.body.style.overflow = 'hidden';
        return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
    }, [close, images.length, index, onIndex]);
    const at = (e) => { const r = e.currentTarget.getBoundingClientRect(); return `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`; };
    const im = images[index];

    return (
        <div className="modal-overlay fixed inset-0 z-[70] flex flex-col bg-night-950/95 backdrop-blur-sm" data-closing={closing || undefined} role="dialog" aria-modal="true" aria-label={`${product.name} photos`}>
            <div className="flex items-center justify-between px-4 py-3 text-white">
                <p className="truncate pr-4 text-sm font-semibold">{product.name}{images.length > 1 && <span className="ml-2 text-white/50">{index + 1} / {images.length}</span>}</p>
                <button type="button" onClick={close} className="pressable rounded-full bg-white/10 p-2 hover:bg-white/20" aria-label="Close"><Icon name="x" /></button>
            </div>
            <div className="modal-panel relative flex flex-1 items-center justify-center overflow-hidden px-4 pb-6"
                onClick={(e) => { if (!im) return; setOrigin(at(e)); setZoom((z) => !z); }}
                onPointerMove={(e) => { if (zoom && e.pointerType === 'mouse') setOrigin(at(e)); }}>
                {im ? (
                    <img src={im.url} alt={product.name} draggable={false} style={{ transformOrigin: origin }}
                        className={`max-h-full max-w-full rounded-2xl object-contain transition-transform duration-300 [transition-timing-function:var(--ease-out)] ${zoom ? 'scale-[2.2] cursor-zoom-out' : 'cursor-zoom-in'}`} />
                ) : (
                    <div className="w-full max-w-md overflow-hidden rounded-2xl"><ProductImage product={product} className="aspect-square" /></div>
                )}
            </div>
            {images.length > 1 && (
                <div className="no-scrollbar flex justify-center gap-2 overflow-x-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                    {images.map((x, i) => (
                        <button key={x.id} type="button" onClick={() => { setZoom(false); onIndex(i); }} aria-label={`Photo ${i + 1}`}
                            className={`pressable h-14 w-14 shrink-0 overflow-hidden rounded-lg ring-2 ${i === index ? 'ring-brand-400' : 'ring-transparent opacity-50'}`}>
                            <img src={x.url} alt="" className="h-full w-full object-cover" />
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
