// Yammbo TV: abre un canal de TV en vivo directamente en el reproductor.

const { buildLiveChannelPlayerHash } = require('stremio/routes/Player/SideDrawer/liveChannelLink');

const iptvBase = () => `${window.location.origin}/iptv`;

// Caché de la sesión: volver del reproductor o cambiar de pestaña no repite
// peticiones. Los fallos se olvidan para poder reintentar.
const cache = new Map();
const fetchJson = (url) => {
    if (!cache.has(url)) {
        const promise = fetch(url)
            .then((response) => response.ok ? response.json() : Promise.reject(new Error(String(response.status))))
            .catch((error) => {
                cache.delete(url);
                throw error;
            });
        cache.set(url, promise);
    }
    return cache.get(url);
};

const detailHref = (id) => `#/detail/tv/${encodeURIComponent(id)}`;

// Abre el canal en el reproductor. Si algo falla (sin CompressionStream, sin
// stream), cae a la ficha del canal, que es lo que hacía el inicio.
// Solo navega la última apertura y solo si el usuario sigue en la misma pantalla: dos toques
// seguidos no apilan dos reproductores, y cambiar de pestaña mientras carga no
// le lleva al reproductor desde otra sección.
// La TV en vivo es solo Premium: sin plan no se pide el stream ni se navega,
// se avisa con onLocked (cada pantalla enseña su aviso).
let openSeq = 0;
const openChannel = (meta, premium, onLocked) => {
    if (!premium) {
        onLocked();
        return;
    }
    const seq = ++openSeq;
    const startHash = window.location.hash;
    const stillHere = () => seq === openSeq && window.location.hash === startHash;
    const fallback = () => {
        if (stillHere()) {
            window.location.href = detailHref(meta.id);
        }
    };
    if (typeof window.CompressionStream !== 'function') {
        fallback();
        return;
    }
    fetchJson(`${iptvBase()}/stream/tv/${encodeURIComponent(meta.id)}.json`)
        .then((data) => {
            const stream = data && Array.isArray(data.streams) ? data.streams[0] : null;
            if (!stream || typeof stream.url !== 'string') {
                throw new Error('no stream');
            }
            return buildLiveChannelPlayerHash({
                id: meta.id,
                name: meta.name,
                stream: {
                    url: stream.url,
                    name: stream.name,
                    description: stream.description || stream.title,
                },
            });
        })
        .then((hash) => {
            if (stillHere()) {
                window.location.href = hash;
            }
        })
        .catch(fallback);
};

module.exports = { iptvBase, fetchJson, detailHref, openChannel };
