// Yammbo Tv: acceso a la API de podcasts (Laravel, mismo origen).

const React = require('react');

const API = '/api/app-tv/podcasts';
const PODCAST_ID = /^MPSP[\w-]{8,80}$/;
const VIDEO_ID = /^[\w-]{11}$/;
const MAX_CACHE = 100;

// Caché de la sesión (promesas): volver de la ficha o cambiar de pestaña no
// repite peticiones, y los fallos se olvidan para poder reintentar. La petición
// se comparte entre quienes la esperan y solo se aborta cuando no queda nadie
// (cada componente cancela la suya al desmontarse).
const cache = new Map();
const abortError = () => {
    const error = new Error('aborted');
    error.name = 'AbortError';
    return error;
};
const fetchJson = (url, signal) => {
    let entry = cache.get(url);
    if (!entry) {
        const controller = new AbortController();
        const created = { controller, refs: 0, done: false, promise: null };
        created.promise = fetch(url, {
            method: 'GET',
            credentials: 'same-origin',
            headers: { Accept: 'application/json' },
            signal: controller.signal
        })
            .then((response) => response.ok ? response.json() : Promise.reject(new Error(String(response.status))))
            .then((data) => {
                created.done = true;
                return data;
            })
            .catch((error) => {
                if (cache.get(url) === created) {
                    cache.delete(url);
                }
                throw error;
            });
        created.promise.catch(() => null);
        if (cache.size >= MAX_CACHE) {
            cache.delete(cache.keys().next().value);
        }
        cache.set(url, created);
        entry = created;
    }
    const shared = entry;
    shared.refs++;
    return new Promise((resolve, reject) => {
        const onAbort = () => {
            shared.refs--;
            if (shared.refs <= 0 && !shared.done) {
                if (cache.get(url) === shared) {
                    cache.delete(url);
                }
                shared.controller.abort();
            }
            reject(abortError());
        };
        if (signal) {
            if (signal.aborted) {
                onAbort();
                return;
            }
            signal.addEventListener('abort', onAbort, { once: true });
        }
        shared.promise.then(resolve, reject).then(() => {
            if (signal) {
                signal.removeEventListener('abort', onAbort);
            }
        });
    });
};

const useJson = (url) => {
    const [state, setState] = React.useState({ url: null, data: null, error: false });
    const [attempt, setAttempt] = React.useState(0);
    React.useEffect(() => {
        if (!url) {
            return;
        }
        const controller = new AbortController();
        setState((prev) => prev.url === url && prev.data !== null ? prev : { url, data: null, error: false });
        fetchJson(url, controller.signal)
            .then((data) => setState({ url, data, error: false }))
            .catch((error) => {
                if (!controller.signal.aborted) {
                    setState({ url, data: null, error: true, missing: error.message === '404' });
                }
            });
        return () => controller.abort();
    }, [url, attempt]);
    const retry = React.useCallback(() => setAttempt((n) => n + 1), []);
    return [state.url === url && url ? state : { url, data: null, error: false }, retry];
};

const toCover = (value) => typeof value === 'string' && /^https?:\/\//.test(value) ? value : null;
const toText = (value) => typeof value === 'string' ? value : '';
const toNumber = (value) => typeof value === 'number' && isFinite(value) ? value : null;

const toEpisode = (episode) => ({
    id: episode.id,
    title: toText(episode.title),
    date: toText(episode.date),
    duration: toText(episode.duration),
    description: toText(episode.description).trim(),
    thumb: toCover(episode.thumb),
    published: toNumber(episode.published),
    views: toNumber(episode.views) || 0
});
const isEpisode = (episode) => !!episode && typeof episode.id === 'string' && VIDEO_ID.test(episode.id);

const toItems = (list) => Array.isArray(list) ?
    list
        .filter((item) => item && typeof item.id === 'string' && PODCAST_ID.test(item.id))
        .map((item) => ({
            id: item.id,
            title: toText(item.title),
            author: toText(item.author),
            cover: toCover(item.cover),
            description: toText(item.description).trim(),
            count: toNumber(item.count),
            latest: isEpisode(item.latest) ? toEpisode(item.latest) : null
        }))
    :
    [];

const toHome = (data) => ({
    rows: Array.isArray(data && data.rows) ?
        data.rows
            .map((row) => ({ key: toText(row && row.key), title: toText(row && row.title), items: toItems(row && row.items) }))
            .filter((row) => row.items.length > 0)
        :
        [],
    featured: toItems(data && data.featured),
    episodes: Array.isArray(data && data.episodes) ?
        data.episodes
            .filter((episode) => isEpisode(episode) && toItems([episode.show]).length > 0)
            .map((episode) => ({ ...toEpisode(episode), show: toItems([episode.show])[0] }))
        :
        []
});

const toPodcast = (data) => {
    const podcast = data && data.podcast;
    if (!podcast || typeof podcast.id !== 'string' || !PODCAST_ID.test(podcast.id)) {
        return null;
    }
    return {
        id: podcast.id,
        title: toText(podcast.title),
        author: toText(podcast.author),
        cover: toCover(podcast.cover),
        description: toText(podcast.description).trim(),
        episodes: Array.isArray(podcast.episodes) ? podcast.episodes.filter(isEpisode).map(toEpisode) : []
    };
};

module.exports = { API, PODCAST_ID, useJson, toItems, toHome, toPodcast };
