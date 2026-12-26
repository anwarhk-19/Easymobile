import { Link } from 'react-router-dom';
import Icon from '../../components/icons';
import { Async, Button } from '../../components/ui';
import { BASE } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { date } from '../../lib/format';
import { inApp } from '../../lib/platform';

const mb = (b) => `${(b / 1048576).toFixed(1)} MB`;

/** /app — download the Android app (APK uploaded in Admin → Android app). */
export default function AppDownload() {
    const state = useApi('/app/android');
    return (
        <div className="mx-auto max-w-4xl space-y-6">
            <section className="surface-night gold-hairline relative overflow-hidden rounded-3xl px-6 py-8 text-white sm:px-10 sm:py-12">
                <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-500/20 blur-3xl" aria-hidden="true" />
                <div className="relative grid items-center gap-8 sm:grid-cols-[1fr_auto]">
                    <div>
                        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-300">Android app</p>
                        <h1 className="mt-2 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">Bhatkal Mobile Hub,<br /><span className="gold-text">in your pocket.</span></h1>
                        <p className="mt-3 max-w-md text-white/70">Search local stock, order from shops, book repairs and track everything, with one tap from your home screen.</p>
                        <Async state={state}>
                            {(r) => (r.available ? (
                                <div className="mt-6">
                                    {inApp() ? <p className="text-sm text-brand-200">You’re using the app. Version {r.version}.</p> : (
                                        <>
                                            <a href={`${BASE}/api/v1/app/android/download`} download={r.file_name}
                                                className="pressable inline-flex items-center gap-3 rounded-2xl bg-gradient-to-r from-brand-300 to-brand-500 px-6 py-3.5 font-bold text-night-900 shadow-[0_10px_30px_-10px_rgb(212_173_78/0.7)]">
                                                <Icon name="download" className="h-5 w-5" />Download for Android
                                            </a>
                                            <p className="mt-2 text-xs text-white/50">Version {r.version} · {mb(r.size_bytes)} · updated {date(r.released_at)}</p>
                                        </>
                                    )}
                                </div>
                            ) : <p className="mt-6 inline-flex rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-brand-200">Coming soon</p>)}
                        </Async>
                    </div>
                    <PhoneMock />
                </div>
            </section>

            <Async state={state}>
                {(r) => r.available && (
                    <div className="grid gap-4 md:grid-cols-2">
                        <section className="card p-5">
                            <h2 className="font-bold text-slate-900">How to install</h2>
                            <ol className="stagger mt-3 space-y-3 text-sm text-slate-700">
                                {['Tap Download for Android and open the file when it finishes.',
                                    'If asked, allow your browser to install apps (Settings → Install unknown apps).',
                                    'Tap Install, then Open. Sign in with your email.'].map((t, i) => (
                                    <li key={t} className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-night-900 text-xs font-bold text-brand-300">{i + 1}</span>{t}</li>
                                ))}
                            </ol>
                            <p className="mt-4 text-xs text-slate-500">Only download the app from this page. Updates are posted here too.</p>
                        </section>
                        <section className="card p-5">
                            <h2 className="font-bold text-slate-900">What’s new in {r.version}</h2>
                            <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{r.notes || 'Faster browsing, smoother animations and the new black & gold look.'}</p>
                        </section>
                    </div>
                )}
            </Async>
            <p className="text-center text-sm text-slate-500">On iPhone? Open this site in Safari and use <b>Share → Add to Home Screen</b>. <Link to="/" className="font-semibold text-brand-700">Back to shopping</Link></p>
        </div>
    );
}

/** A small phone illustration with a gentle float (decorative; static with reduced motion). */
function PhoneMock() {
    return (
        <div className="mx-auto hidden w-40 motion-safe:animate-[float_6s_ease-in-out_infinite] sm:block" aria-hidden="true">
            <div className="rounded-[2rem] bg-gradient-to-b from-night-600 to-night-950 p-2 shadow-2xl ring-1 ring-brand-500/30">
                <div className="flex h-72 flex-col items-center justify-center gap-3 rounded-[1.6rem] bg-night-900">
                    <img src={`${BASE}/icons/icon-192.png`} alt="" className="h-16 w-16 rounded-2xl shadow-lg" />
                    <span className="text-xs font-semibold text-brand-200">Bhatkal Mobile Hub</span>
                </div>
            </div>
        </div>
    );
}
