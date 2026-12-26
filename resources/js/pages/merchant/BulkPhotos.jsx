import { useState } from 'react';
import Icon from '../../components/icons';
import { Alert, Async, Badge, Button, Checkbox, Input, PageHeader, Section } from '../../components/ui';
import { post } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { useToast } from '../../lib/toast';

const BATCH = 10; // stays under typical hosting limits on files per request

export default function BulkPhotos() {
    const toast = useToast();
    const list = useApi('/merchant/products/photos');
    const [files, setFiles] = useState([]);
    const [replace, setReplace] = useState(false);
    const [busy, setBusy] = useState(false);
    const [progress, setProgress] = useState(0);
    const [result, setResult] = useState(null);
    const [filter, setFilter] = useState('missing');
    const [q, setQ] = useState('');

    const upload = async () => {
        setBusy(true);
        setProgress(0);
        const matched = [];
        const unmatched = [];
        try {
            for (let i = 0; i < files.length; i += BATCH) {
                const r = await post('/merchant/products/photos', { photos: files.slice(i, i + BATCH), replace }, { form: true });
                matched.push(...r.matched);
                unmatched.push(...r.unmatched);
                setProgress(Math.min(files.length, i + BATCH));
            }
            setResult({ matched, unmatched });
            setFiles([]);
            toast(`${matched.length} photo(s) added`);
            list.reload();
        } catch (e) {
            setResult({ matched, unmatched, error: e.message });
            toast(e.message, 'error');
        } finally {
            setBusy(false);
        }
    };

    const copy = (t) => navigator.clipboard?.writeText(t).then(() => toast(`Copied ${t}`));

    return (
        <div className="mx-auto max-w-3xl space-y-4">
            <PageHeader back="/merchant/products" title="Bulk photos" subtitle="Add photos to many products at once. Each photo is matched by its file name." />

            <Section title="1. Choose photos">
                <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center hover:border-brand-500 hover:bg-brand-50">
                    <Icon name="upload" className="h-7 w-7 text-slate-400" />
                    <span className="font-semibold text-brand-700">{files.length ? `${files.length} photo(s) selected — tap to add more` : 'Select photos'}</span>
                    <span className="text-xs text-slate-500">JPG, PNG or WEBP, up to 5 MB each. Name them like <b>samsung-galaxy-s24.jpg</b>.</span>
                    <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const picked = [...e.target.files]; setFiles((f) => [...f, ...picked]); setResult(null); e.target.value = ''; }} />
                </label>
                {files.length > 0 && (
                    <ul className="mt-3 flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
                        {files.map((f, i) => <li key={i} className="flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-xs">{f.name}<button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))}><Icon name="x" className="h-3 w-3" /></button></li>)}
                    </ul>
                )}
                <Checkbox className="mt-4" label="Replace existing photos of matched products (otherwise photos are added)" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
                <Button className="mt-4 w-full sm:w-auto" busy={busy} disabled={!files.length} onClick={upload}>
                    {busy ? `Uploading ${progress}/${files.length}…` : `Upload ${files.length || ''} photo(s)`}
                </Button>
            </Section>

            {result && (
                <Section title="Result">
                    {result.error && <div className="mb-3"><Alert tone="red">{result.error}</Alert></div>}
                    {result.matched.length > 0 && (
                        <ul className="space-y-1 text-sm">{result.matched.map((m, i) => <li key={i} className="flex gap-2"><span className="text-emerald-600">✓</span><span className="min-w-0"><b>{m.file}</b> → {m.label} <span className="text-slate-500">({m.products} product{m.products > 1 ? 's' : ''})</span></span></li>)}</ul>
                    )}
                    {result.unmatched.length > 0 && (
                        <div className="mt-3">
                            <Alert tone="amber" title={`${result.unmatched.length} photo(s) didn't match any product`}>Rename them using the names in the list below, then upload again.</Alert>
                            <ul className="mt-2 flex flex-wrap gap-1.5">{result.unmatched.map((f) => <li key={f}><Badge tone="amber">{f}</Badge></li>)}</ul>
                        </div>
                    )}
                </Section>
            )}

            <Section title="2. File names to use" action={list.data && <Badge tone={list.data.missing ? 'amber' : 'green'}>{list.data.missing ? `${list.data.missing} phones need photos` : 'All phones have photos'}</Badge>}>
                <p className="mb-3 text-sm text-slate-600">Name each photo after the phone; it's added to every storage variant. For more photos of the same phone, add <b>-2</b>, <b>-3</b>… (e.g. <code>samsung-galaxy-s24-2.jpg</code>). To target one exact product, name the file after its SKU.</p>
                <div className="mb-3 flex flex-wrap gap-2">
                    <Input type="search" className="!w-auto flex-1 !py-2 text-sm" placeholder="Search phones" value={q} onChange={(e) => setQ(e.target.value)} />
                    {[['missing', 'Needs photo'], ['all', 'All']].map(([v, t]) => <button key={v} className={`chip ${filter === v ? 'chip-active' : ''}`} onClick={() => setFilter(v)}>{t}</button>)}
                </div>
                <Async state={list}>
                    {(d) => {
                        const rows = d.models.filter((m) => (filter === 'all' || m.with_photo === 0) && (!q || m.label.toLowerCase().includes(q.toLowerCase())));
                        return rows.length === 0 ? <p className="text-sm text-slate-500">{filter === 'missing' ? 'Every phone has at least one photo.' : 'No phones match.'}</p> : (
                            <ul className="divide-y divide-slate-100">
                                {rows.map((m) => (
                                    <li key={m.file_name} className="flex items-center justify-between gap-3 py-2.5">
                                        <span className="min-w-0"><span className="block truncate text-sm font-semibold text-slate-900">{m.label}</span><span className="text-xs text-slate-500">{m.variants} variant{m.variants > 1 ? 's' : ''} · {m.with_photo ? `${m.with_photo} with photo` : 'no photo yet'}</span></span>
                                        <button type="button" onClick={() => copy(`${m.file_name}.jpg`)} className="flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 font-mono text-xs text-slate-700 hover:bg-slate-200" title="Copy file name">{m.file_name}.jpg<Icon name="file" className="h-3.5 w-3.5" /></button>
                                    </li>
                                ))}
                            </ul>
                        );
                    }}
                </Async>
            </Section>
        </div>
    );
}
