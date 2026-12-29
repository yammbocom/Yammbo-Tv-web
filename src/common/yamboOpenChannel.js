// Yammbo TV: abre un canal en vivo o un título propio directamente en el reproductor.

const { buildPlayerHash, buildLiveChannelPlayerHash } = require('stremio/routes/Player/SideDrawer/liveChannelLink');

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

// Si algo falla (sin CompressionStream, sin stream), cae a la ficha, que es lo que
// hacía el inicio. Solo navega la última apertura y solo si el usuario sigue en la
// misma pantalla: dos toques seguidos no apilan dos reproductores, y cambiar de
// pestaña mientras carga no le lleva al reproductor desde otra sección.
let openSeq = 0;
const openInPlayer = (fallbackHref, streamUrl, toHash) => {
    const seq = ++openSeq;
    const startHash = window.location.hash;
    const stillHere = () => seq === openSeq && window.location.hash === startHash;
    const fallback = () => {
        if (stillHere()) {
            window.location.href = fallbackHref;
        }
    };
    if (typeof window.CompressionStream !== 'function') {
        fallback();
        return;
    }
    fetchJson(streamUrl)
        .then((data) => {
            const stream = data && Array.isArray(data.streams) ? data.streams[0] : null;
            if (!stream || typeof stream.url !== 'string') {
                throw new Error('no stream');
            }
            return toHash({
                url: stream.url,
                name: stream.name,
                description: stream.description || stream.title,
            });
        })
        .then((hash) => {
            if (stillHere()) {
                window.location.href = hash;
            }
        })
        .catch(fallback);
};

// La TV en vivo es solo Premium: sin plan no se pide el stream ni se navega,
// se avisa con onLocked (cada pantalla enseña su aviso).
const openChannel = (meta, premium, onLocked) => {
    if (!premium) {
        onLocked();
        return;
    }
    openInPlayer(
        detailHref(meta.id),
        `${iptvBase()}/stream/tv/${encodeURIComponent(meta.id)}.json`,
        (stream) => buildLiveChannelPlayerHash({ id: meta.id, name: meta.name, stream })
    );
};

// Contenido propio (/extras/): es gratis, no mira el plan.
const openTitle = ({ type, id, videoId, fallback }) => {
    const base = `${window.location.origin}/extras`;
    openInPlayer(
        fallback,
        `${base}/stream/${type}/${encodeURIComponent(videoId)}.json`,
        (stream) => buildPlayerHash({ stream, manifestUrl: `${base}/manifest.json`, type, id, videoId })
    );
};

module.exports = { iptvBase, fetchJson, detailHref, openChannel, openTitle };
