import { useState } from 'react';
import Icon from '../../components/icons';
import { Alert, Async, Button, ConfirmDialog, Field, Input, PageHeader, Section, Textarea } from '../../components/ui';
import { apiUrl, del, tokenStore } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { useToast } from '../../lib/toast';
import { dateTime } from '../../lib/format';

const mb = (b) => `${(b / 1048576).toFixed(1)} MB`;

/** XHR upload so the admin sees progress for a multi-megabyte APK. */
function upload(form, onProgress) {
    return new Promise((resolve, reject) => {
        const x = new XMLHttpRequest();
        x.open('POST', apiUrl('/admin/app-release'));
        x.setRequestHeader('Accept', 'application/json');
        const t = tokenStore.get();
        if (t) x.setRequestHeader('Authorization', `Bearer ${t}`);
        x.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
        x.onload = () => {
            let data = {};
            try { data = JSON.parse(x.responseText); } catch { /* non-JSON error page */ }
            if (x.status >= 200 && x.status < 300) resolve(data);
            else if (x.status === 413) reject(Object.assign(new Error('The file is bigger than the server allows. Raise upload_max_filesize and post_max_size in hPanel → PHP configuration.'), { errors: {} }));
            else reject(Object.assign(new Error((data.errors && Object.values(data.errors)[0]?.[0]) || data.message || 'Upload failed.'), { errors: data.errors || {} }));
        };
        x.onerror = () => reject(Object.assign(new Error('Upload failed: check your connection.'), { errors: {} }));
        x.send(form);
    });
}

export default function AppRelease() {
    const state = useApi('/admin/app-release');
    const toast = useToast();
    const [file, setFile] = useState(null);
    const [version, setVersion] = useState('');
    const [code, setCode] = useState('');
    const [notes, setNotes] = useState('');
    const [progress, setProgress] = useState(null);
    const [errors, setErrors] = useState({});
    const [confirm, setConfirm] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        const f = new FormData();
        f.append('apk', file); f.append('version', version.trim());
        if (code) f.append('version_code', code);
        if (notes.trim()) f.append('notes', notes.trim());
        setErrors({}); setProgress(0);
        try {
            const r = await upload(f, setProgress);
            toast(r.message); setFile(null); setVersion(''); setCode(''); setNotes(''); state.reload();
        } catch (err) { setErrors(err.errors); toast(err.message, 'error'); } finally { setProgress(null); }
    };

    return (
        <div className="mx-auto max-w-3xl space-y-5">
            <PageHeader title="Android app" subtitle="Upload the app’s APK. Customers download it from the website’s Get the app page." />
            <Async state={state}>
                {({ release: r, downloads }) => (
                    <Section title="Current release">
                        {r.available ? (
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    <span className="rounded-2xl bg-night-900 p-3 text-brand-300"><Icon name="android" className="h-6 w-6" /></span>
                                    <div>
                                        <p className="font-bold text-slate-900">Version {r.version}{r.version_code ? <span className="font-normal text-slate-500"> (build {r.version_code})</span> : null}</p>
                                        <p className="text-sm text-slate-600">{mb(r.size_bytes)} · published {dateTime(r.released_at)} · <span className="tabular">{downloads}</span> downloads</p>
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    <Button as="a" href="/app" target="_blank" variant="secondary" size="sm">View download page</Button>
                                    <button type="button" className="pressable rounded-lg px-3 py-1.5 text-sm font-semibold text-red-600 hover:bg-red-50" onClick={() => setConfirm(true)}>Remove</button>
                                </div>
                            </div>
                        ) : <Alert tone="amber" icon="alert" title="No app published yet">The Get the app page shows “Coming soon” until you upload an APK.</Alert>}
                        <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} tone="danger" title="Remove the Android app?" message="The download page will show “Coming soon”. People who installed it keep using it."
                            confirmText="Remove" onConfirm={async () => { await del('/admin/app-release'); setConfirm(false); state.reload(); toast('Android app removed'); }} />
                    </Section>
                )}
            </Async>

            <Section title="Publish a new version">
                <form className="space-y-4" onSubmit={submit}>
                    <Field label="APK file" required error={errors.apk} hint="The app-release.apk (or app-debug.apk) from the GitHub build. Max 150 MB.">
                        <label className={`pressable flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed px-4 py-4 text-sm ${file ? 'border-brand-400 bg-brand-50' : 'border-slate-300 bg-slate-50 hover:border-brand-400'}`}>
                            <Icon name="upload" className="h-5 w-5 text-brand-700" />
                            <span className="min-w-0 flex-1 truncate">{file ? <><b>{file.name}</b> · {mb(file.size)}</> : 'Choose the .apk file'}</span>
                            <input type="file" accept=".apk,application/vnd.android.package-archive" className="sr-only" onChange={(e) => setFile(e.target.files[0] || null)} />
                        </label>
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Version" required error={errors.version} hint="e.g. 1.0.3"><Input value={version} onChange={(e) => setVersion(e.target.value)} placeholder="1.0.0" /></Field>
                        <Field label="Build number" error={errors.version_code} hint="Optional. Increases with every build."><Input type="number" min="1" value={code} onChange={(e) => setCode(e.target.value)} /></Field>
                    </div>
                    <Field label="What’s new" error={errors.notes}><Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Shown on the download page." /></Field>
                    {progress !== null && (
                        <div className="anim-fade" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                            <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full origin-left rounded-full bg-gradient-to-r from-brand-400 to-brand-600 transition-transform duration-200" style={{ transform: `scaleX(${progress / 100})` }} /></div>
                            <p className="mt-1 text-xs text-slate-500">Uploading… {progress}%</p>
                        </div>
                    )}
                    <Button busy={progress !== null} disabled={!file || !version.trim()}><Icon name="upload" className="h-4 w-4" />Publish</Button>
                </form>
            </Section>
        </div>
    );
}
