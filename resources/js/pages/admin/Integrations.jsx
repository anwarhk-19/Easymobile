import { useEffect, useState } from 'react';
import Icon from '../../components/icons';
import { Alert, Async, Badge, Button, Field, Input, PageHeader, Select } from '../../components/ui';
import { post, put } from '../../lib/api';
import { useAction, useApi } from '../../lib/hooks';
import { useToast } from '../../lib/toast';

/** One input per field. Secrets show "saved ••••1234" and are only replaced when a new value is typed. */
function FieldInput({ name, f, value, onChange, cleared, onClear, placeholder, options, hint, error }) {
    const source = f.source === 'admin' ? <Badge tone="teal">Saved here</Badge> : f.is_set ? <Badge>From server .env</Badge> : <Badge tone="amber">Not set</Badge>;
    return (
        <Field label={<span className="flex items-center justify-between gap-2">{f.label}{source}</span>} hint={hint} error={error}>
            {options ? (
                <Select value={value ?? ''} onChange={(e) => onChange(name, e.target.value)} options={options} />
            ) : (
                <Input type={f.secret ? 'password' : 'text'} autoComplete="off" spellCheck={false} value={value ?? ''} onChange={(e) => onChange(name, e.target.value)}
                    placeholder={f.secret ? (cleared ? 'Will be removed on save' : f.hint ? `Saved ${f.hint} — type to replace` : placeholder) : placeholder} />
            )}
            {f.source === 'admin' && !options && (
                <button type="button" onClick={() => onClear(name)} className={`mt-1 text-xs font-semibold ${cleared ? 'text-red-600' : 'text-slate-500 hover:text-red-600'}`}>
                    {cleared ? 'Will use the server .env value — undo' : 'Remove saved value (use server .env)'}
                </button>
            )}
        </Field>
    );
}

function SectionCard({ section, title, icon, intro, fields, data, onSaved, children, testLabel, test }) {
    const toast = useToast();
    const initial = () => Object.fromEntries(Object.keys(fields).map((k) => [k, data[k].secret ? '' : data[k].value]));
    const [vals, setVals] = useState(initial);
    const [clear, setClear] = useState([]);
    const [result, setResult] = useState(null);
    useEffect(() => { setVals(initial()); setClear([]); }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

    // Send only what changed: untouched fields keep coming from the server's .env.
    const changes = () => { const start = initial(); return Object.fromEntries(Object.entries(vals).filter(([k, v]) => (data[k].secret ? v !== '' : v !== start[k]))); };
    const save = useAction(() => put(`/admin/integrations/${section}`, { ...changes(), clear }), {
        onSuccess: (r) => { toast(`${title} settings saved`); setResult(null); onSaved(r.integrations); },
        onError: (e) => toast(e.message, 'error'),
    });
    const set = (k, v) => setVals((s) => ({ ...s, [k]: v }));
    const toggleClear = (k) => setClear((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k]));

    return (
        <section className="card overflow-hidden">
            <div className="flex items-start gap-3 border-b border-slate-100 p-5">
                <span className="rounded-xl bg-brand-50 p-2.5 text-brand-600"><Icon name={icon} /></span>
                <div className="min-w-0"><h2 className="font-bold text-slate-900">{title}</h2><p className="mt-0.5 text-sm text-slate-600">{intro}</p></div>
            </div>
            <form className="space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); save.run(); }}>
                {Object.entries(fields).map(([k, cfg]) => (
                    <FieldInput key={k} name={k} f={data[k]} value={vals[k]} onChange={set} cleared={clear.includes(k)} onClear={toggleClear} error={save.errors[k]} {...cfg} />
                ))}
                {children?.({ vals, setResult })}
                {result && <Alert tone={result.ok ? 'green' : 'red'} icon={result.ok ? 'check' : 'alert'}>{result.message}</Alert>}
                <div className="flex flex-wrap gap-2">
                    <Button busy={save.busy}>Save</Button>
                    {test && <Button type="button" variant="secondary" onClick={async () => setResult(await test(vals))}>{testLabel}</Button>}
                </div>
            </form>
        </section>
    );
}

function MailTest({ setResult, run }) {
    const [email, setEmail] = useState('');
    return (
        <div className="rounded-xl bg-slate-50 p-3">
            <p className="mb-2 text-sm font-semibold text-slate-700">Send a test email</p>
            <div className="flex gap-2">
                <Input type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                <Button type="button" variant="secondary" disabled={!email.includes('@')} onClick={async () => setResult(await run('mail', { email }))}>Send</Button>
            </div>
            <p className="mt-1 text-xs text-slate-500">Save first.</p>
        </div>
    );
}

export default function Integrations() {
    const state = useApi('/admin/integrations');
    const [phone, setPhone] = useState('');
    const runTest = async (section, body = {}) => {
        try { return await post(`/admin/integrations/${section}/test`, body); } catch (e) { return { ok: false, message: e.message }; }
    };

    return (
        <div className="mx-auto max-w-3xl space-y-5">
            <PageHeader title="Integrations" subtitle="Connect SMS and photo storage. Saved values override the server's .env; secret keys are stored encrypted and never shown again." />
            <Async state={state}>
                {({ integrations: d }) => (
                    <>
                        <SectionCard section="sms" title="SMS (Twilio)" icon="message" data={d.sms} onSaved={(x) => state.setData({ integrations: x })}
                            intro="Sends login OTP codes and order/repair updates by SMS. Find these in the Twilio Console → Account info and Messaging → Services."
                            fields={{
                                sms_driver: { options: [{ value: 'log', label: 'Log only (no SMS sent — testing)' }, { value: 'twilio', label: 'Twilio' }] },
                                twilio_sid: { placeholder: 'AC…', hint: 'Starts with AC.' },
                                twilio_token: { placeholder: 'Auth token' },
                                twilio_messaging_service_sid: { placeholder: 'MG… (recommended)', hint: 'Use a Messaging Service, or fill in From below instead.' },
                                twilio_from: { placeholder: '+1… or sender ID', hint: 'A Twilio number (+E.164) or an approved sender ID.' },
                            }}
                            testLabel="Check connection" test={() => runTest('sms')}>
                            {({ setResult }) => (
                                <div className="rounded-xl bg-slate-50 p-3">
                                    <p className="mb-2 text-sm font-semibold text-slate-700">Send a test SMS</p>
                                    <div className="flex gap-2">
                                        <Input type="tel" inputMode="numeric" maxLength={10} placeholder="10-digit mobile number" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} />
                                        <Button type="button" variant="secondary" disabled={phone.length !== 10} onClick={async () => setResult(await runTest('sms', { phone }))}>Send</Button>
                                    </div>
                                    <p className="mt-1 text-xs text-slate-500">Save first. Sends one SMS (Twilio charges apply). Indian numbers need India enabled in Twilio’s Geo permissions and DLT registration.</p>
                                </div>
                            )}
                        </SectionCard>

                        <SectionCard section="mail" title="Email (SMTP)" icon="message" data={d.mail} onSaved={(x) => state.setData({ integrations: x })}
                            intro="Sends sign-in codes by email. With Hostinger email: host smtp.hostinger.com, port 465, SSL, and the full email address and its password."
                            fields={{
                                mail_mailer: { options: [{ value: 'log', label: 'Log only (no email sent — testing)' }, { value: 'smtp', label: 'SMTP' }] },
                                mail_host: { placeholder: 'smtp.hostinger.com' },
                                mail_port: { placeholder: '465' },
                                mail_scheme: { options: [{ value: 'smtps', label: 'SSL (port 465)' }, { value: 'smtp', label: 'STARTTLS / none (port 587 or 25)' }] },
                                mail_username: { placeholder: 'noreply@yourdomain.com' },
                                mail_password: { placeholder: 'Email account password' },
                                mail_from_address: { placeholder: 'noreply@yourdomain.com', hint: 'Usually the same as the username.' },
                                mail_from_name: { placeholder: 'Bhatkal Mobile Hub' },
                            }}>
                            {({ setResult }) => <MailTest setResult={setResult} run={runTest} />}
                        </SectionCard>

                        <SectionCard section="storage" title="Photo storage (Cloudflare R2)" icon="upload" data={d.storage} onSaved={(x) => state.setData({ integrations: x })}
                            intro="Where product, shop and technician photos are saved. Photos uploaded earlier keep working when you switch."
                            fields={{
                                media_disk: { options: [{ value: 'public', label: 'This server' }, { value: 'r2', label: 'Cloudflare R2' }] },
                                r2_key: { placeholder: 'Access Key ID' },
                                r2_secret: { placeholder: 'Secret Access Key' },
                                r2_bucket: { placeholder: 'e.g. mobihub', hint: 'The bucket name only.' },
                                r2_endpoint: { placeholder: 'https://<account-id>.r2.cloudflarestorage.com', hint: 'Without the bucket name at the end.' },
                                r2_public_url: { placeholder: 'https://pub-….r2.dev', hint: 'R2 → bucket → Settings → Public access.' },
                            }}
                            testLabel="Test upload" test={() => runTest('storage')} />

                        <SectionCard section="login" title="Login methods" icon="user" data={d.login} onSaved={(x) => state.setData({ integrations: x })}
                            intro="Customers, shops and technicians always sign in with a code sent to their email. Turn on mobile number sign-in only once an SMS provider (Twilio) is set up above."
                            fields={{
                                phone_login: { options: [{ value: '0', label: 'Off — email sign-in only' }, { value: '1', label: 'On — email or mobile number (SMS code)' }] },
                            }} />

                        <SectionCard section="otp" title="Login testing" icon="shield" data={d.otp} onSaved={(x) => state.setData({ integrations: x })}
                            intro="A fixed OTP that signs in without SMS, for testing. Turn it off (type off) before real customers use the site."
                            fields={{
                                otp_test_code: { placeholder: '998001', hint: '6 digits, or “off” to disable.' },
                                otp_test_phones: { placeholder: '*', hint: '* = every number, or 10-digit numbers separated by commas.' },
                            }} />
                    </>
                )}
            </Async>
        </div>
    );
}
