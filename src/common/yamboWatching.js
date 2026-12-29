// Yammbo TV: «Continuar viendo». La lista del core solo apunta lo que se ve en
// su propio <video>; casi todo se ve en un reproductor incrustado y no salía.
// Esta vive en la cuenta, así que es la misma en todos los dispositivos.

const createAccountList = require('./yamboAccountList');

const IMPORTED_KEY = 'yambo_watching_imported';
const TYPES = ['movie', 'series', 'tv'];

const toSeconds = (ms) => typeof ms === 'number' && isFinite(ms) && ms > 0 ? Math.min(1000000, Math.floor(ms / 1000)) : 0;

// Lo que el core tenía guardado en este navegador, con sus mismas reglas.
const readCoreItems = () => {
    const stored = JSON.parse(window.localStorage.getItem('library_recent'));
    return Object.values(stored && stored.items || {})
        .filter((item) => item && item.state && item.state.timeOffset > 0 && (!item.removed || item.temp) &&
            TYPES.includes(item.type) && typeof item._id === 'string' && item._id.length > 0 && item._id.length <= 191 &&
            typeof item.name === 'string' && item.name.trim().length > 0)
        .map((item) => {
            const videoId = typeof item.state.video_id === 'string' && item.state.video_id.length <= 191 ? item.state.video_id : null;
            const episode = item.type === 'series' && videoId !== null ? /:(\d{1,5}):(\d{1,5})$/.exec(videoId) : null;
            const at = Date.parse(item.state.lastWatched || item._mtime);
            return {
                meta_id: item._id,
                meta_type: item.type,
                name: item.name.slice(0, 1000),
                poster: typeof item.poster === 'string' ? item.poster : null,
                video_id: videoId,
                season: episode ? parseInt(episode[1], 10) : null,
                episode: episode ? parseInt(episode[2], 10) : null,
                position: item.type === 'tv' ? 0 : toSeconds(item.state.timeOffset),
                duration: item.type === 'tv' ? 0 : toSeconds(item.state.duration),
                at: at > 0 ? at : null
            };
        })
        .sort((a, b) => (b.at || 0) - (a.at || 0))
        .slice(0, 100);
};

// Una sola vez por navegador: así nadie pierde lo que ya tenía a medias.
const importCoreItems = (post) => {
    let items = [];
    try {
        if (window.localStorage.getItem(IMPORTED_KEY)) {
            return Promise.resolve();
        }
        items = readCoreItems();
    } catch (_) { /* nada que importar */ }
    const done = () => {
        try {
            window.localStorage.setItem(IMPORTED_KEY, '1');
        } catch (_) { /* se volverá a intentar; el servidor no duplica */ }
    };
    if (items.length === 0) {
        done();
        return Promise.resolve();
    }
    return post('/import', { items })
        .then(done, (error) => {
            // 422: esos datos no entrarán nunca. Lo demás (red, sesión) se reintenta.
            if (error.message === '422') {
                done();
            }
        });
};

const list = createAccountList({ url: '/api/app-tv/watching', storageKey: 'yambo_watching', before: importCoreItems });

// El mismo número puede ser una película y, además, otra serie.
const isSame = (item, id, type) => item.meta_id === id && item.meta_type === type;
const without = (items, id, type) => items.filter((item) => !isSame(item, id, type));

const save = (item, urgent) => {
    return list.change((items) => [{ ...item, last_at: Date.now() }].concat(without(items, item.meta_id, item.meta_type)), '', item, urgent)
        .catch(() => null);
};

const remove = (id, type) => {
    return list.change((items) => without(items, id, type), '/remove', { meta_id: id, meta_type: type })
        .catch(() => null);
};

const find = (id, type) => list.getState().items.find((item) => isSame(item, id, type)) || null;

module.exports = {
    save,
    remove,
    find,
    load: list.load,
    getState: list.getState,
    useYamboWatching: list.useList,
    useRefreshWatching: list.useRefresh
};
