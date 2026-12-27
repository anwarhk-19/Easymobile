import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

/** Loads data from the API, re-running when `deps` change. Returns { data, error, loading, reload, setData }. */
export function useApi(path, params = null, deps = []) {
    const [state, setState] = useState({ data: null, error: null, loading: !!path });
    const ctrl = useRef();
    const key = path ? path + JSON.stringify(params || {}) : null;

    const load = useCallback(() => {
        if (!path) return;
        ctrl.current?.abort();
        ctrl.current = new AbortController();
        setState((s) => ({ ...s, loading: true, error: null }));
        api(path, { params, signal: ctrl.current.signal })
            .then((data) => setState({ data, error: null, loading: false }))
            .catch((error) => error.name !== 'AbortError' && setState({ data: null, error, loading: false }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key, ...deps]);

    useEffect(() => {
        load();
        return () => ctrl.current?.abort();
    }, [load]);

    return { ...state, reload: load, setData: (d) => setState((s) => ({ ...s, data: typeof d === 'function' ? d(s.data) : d })) };
}

/**
 * Infinite list for paginated endpoints. Same shape as useApi (data is the paginator, with `data` holding
 * every row loaded so far), plus loadMore / hasMore / loadingMore / moreError for <LoadMore>.
 * Changing path or params starts again from page 1. reload() refreshes every page already loaded.
 */
export function usePaged(path, params = null) {
    const [state, setState] = useState({ data: null, error: null, loading: !!path, loadingMore: false, moreError: null });
    const ctrl = useRef();
    const busy = useRef(false);
    const key = path ? path + JSON.stringify(params || {}) : null;
    const keyRef = useRef(key);
    keyRef.current = key;

    const fetchPage = (page, signal) => api(path, { params: { ...(params || {}), page }, signal });

    const load = useCallback(async (pages = 1) => {
        if (!path) { setState({ data: null, error: null, loading: false, loadingMore: false, moreError: null }); return; }
        ctrl.current?.abort();
        ctrl.current = new AbortController();
        const signal = ctrl.current.signal;
        busy.current = false;
        setState((s) => ({ ...s, loading: true, error: null, moreError: null }));
        try {
            const results = await Promise.all(Array.from({ length: pages }, (_, i) => fetchPage(i + 1, signal)));
            const last = results[results.length - 1];
            setState({ data: { ...last, data: results.flatMap((r) => r.data) }, error: null, loading: false, loadingMore: false, moreError: null });
        } catch (error) {
            if (error.name !== 'AbortError') setState({ data: null, error, loading: false, loadingMore: false, moreError: null });
        }
    }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => { load(1); return () => ctrl.current?.abort(); }, [load]);

    const hasMore = !!state.data && state.data.current_page < state.data.last_page;
    const loadMore = useCallback(async () => {
        if (busy.current || !state.data || state.data.current_page >= state.data.last_page) return;
        busy.current = true;
        const startedKey = keyRef.current;
        setState((s) => ({ ...s, loadingMore: true, moreError: null }));
        try {
            const next = await fetchPage(state.data.current_page + 1, ctrl.current?.signal);
            if (keyRef.current !== startedKey) return; // filters changed meanwhile
            setState((s) => {
                const seen = new Set(s.data.data.map((r) => r.id ?? JSON.stringify(r)));
                return { ...s, loadingMore: false, data: { ...next, data: [...s.data.data, ...next.data.filter((r) => !seen.has(r.id ?? JSON.stringify(r)))] } };
            });
        } catch (error) {
            if (error.name !== 'AbortError') setState((s) => ({ ...s, loadingMore: false, moreError: error }));
        } finally { busy.current = false; }
    }, [state.data]); // eslint-disable-line react-hooks/exhaustive-deps

    return {
        ...state, hasMore, loadMore,
        reload: () => load(Math.max(1, state.data?.current_page || 1)),
        setData: (d) => setState((s) => ({ ...s, data: typeof d === 'function' ? d(s.data) : d })),
    };
}

/** Wraps an async action with busy state + error capture for forms and buttons. */
export function useAction(fn, { onSuccess, onError } = {}) {
    const [busy, setBusy] = useState(false);
    const [errors, setErrors] = useState({});
    const run = async (...args) => {
        setBusy(true);
        setErrors({});
        try {
            const r = await fn(...args);
            onSuccess?.(r);
            return r;
        } catch (e) {
            setErrors(e.errors || {});
            onError?.(e);
            return undefined;
        } finally {
            setBusy(false);
        }
    };
    return { run, busy, errors, setErrors };
}

let metaCache = null;
let metaPromise = null;
export function useMeta() {
    const [meta, setMeta] = useState(metaCache);
    useEffect(() => {
        if (metaCache) return;
        metaPromise ??= api('/meta').then((m) => (metaCache = m));
        metaPromise.then(setMeta).catch(() => { metaPromise = null; });
    }, []);
    return meta;
}

export function useDebounced(value, ms = 300) {
    const [v, setV] = useState(value);
    useEffect(() => {
        const t = setTimeout(() => setV(value), ms);
        return () => clearTimeout(t);
    }, [value, ms]);
    return v;
}

export function useForm(initial) {
    const [values, setValues] = useState(initial);
    const set = (k) => (e) => {
        const v = e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'file' ? (e.target.multiple ? [...e.target.files] : e.target.files[0]) : e.target.value) : e;
        setValues((s) => ({ ...s, [k]: v }));
    };
    return { values, setValues, set, field: (k) => ({ value: values[k] ?? '', onChange: set(k), name: k }) };
}
