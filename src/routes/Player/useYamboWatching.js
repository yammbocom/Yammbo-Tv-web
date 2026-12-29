// Yammbo TV: apunta en «Continuar viendo» lo que se ve en el reproductor, venga
// de donde venga el avance (vídeo propio, reproductor externo o YouTube), y dice
// desde qué segundo seguir.

const React = require('react');
const yamboWatching = require('stremio/common/yamboWatching');

const TYPES = ['movie', 'series', 'tv'];
// Abrir algo por error no lo mete en la lista.
const MIN_PLAYED = 15;
const SAVE_EVERY = 20;
const FINISHED = 0.95;
// Lo que se espera a la lista antes de empezar: seguir donde se dejó en otro
// dispositivo no puede costar que el vídeo no arranque.
const MAX_WAIT = 1500;
const YOUTUBE_ENDED = 0;

const seconds = (value) => typeof value === 'number' && isFinite(value) && value > 0 ? Math.min(1000000, Math.floor(value)) : 0;

const toItem = (meta, video, videoId) => ({
    meta_id: meta.id,
    meta_type: meta.type,
    name: meta.name.slice(0, 1000),
    poster: typeof meta.poster === 'string' ? meta.poster : null,
    video_id: videoId,
    season: meta.type === 'series' && video && video.season ? video.season : null,
    episode: meta.type === 'series' && video && video.episode ? video.episode : null,
    episode_title: meta.type === 'series' && video && typeof video.title === 'string' ? video.title.slice(0, 1000) : null
});

const findNextVideo = (videos, video) => {
    const isAfter = (a, b) => a.season > b.season || (a.season === b.season && a.episode > b.episode);
    return videos.reduce((next, other) => {
        const released = other.released ? new Date(other.released).getTime() : NaN;
        const available = isNaN(released) || released <= Date.now();
        return other.season > 0 && available && isAfter(other, video) && (next === null || isAfter(next, other)) ? other : next;
    }, null);
};

const useYamboWatching = ({ urlParams, meta, streamVideoId, enabled, video, embedUrl, embedIsYouTube, embedFrameRef, embedLoads, attempt }) => {
    const { type, id, videoId } = urlParams;
    const key = enabled && id && videoId ? `${type}|${id}|${videoId}` : null;

    const [ready, setReady] = React.useState(false);
    React.useEffect(() => {
        let active = true;
        const done = () => active && setReady(true);
        const timeout = setTimeout(done, MAX_WAIT);
        yamboWatching.load().then(done);
        return () => {
            active = false;
            clearTimeout(timeout);
        };
    }, []);
    // Se fija al empezar: si cambiara mientras se ve, reiniciaría el vídeo.
    const resume = React.useMemo(() => {
        const item = ready && key !== null ? yamboWatching.find(id, type) : null;
        const started = item !== null && item.video_id === videoId && type !== 'tv' && item.position > MIN_PLAYED;
        return started && !(item.duration > 0 && item.position >= item.duration * FINISHED) ? item.position : 0;
    }, [ready, key, attempt]);

    const sessionRef = React.useRef(null);
    const commit = React.useCallback((session, urgent) => {
        if (session === null || session.item === null || session.finished || session.played < MIN_PLAYED) {
            return;
        }
        const live = session.item.meta_type === 'tv';
        const position = live ? 0 : session.position;
        if (session.savedPosition === position) {
            return;
        }
        session.savedPosition = position;
        session.savedAt = Date.now();
        yamboWatching.save({ ...session.item, position, duration: live ? 0 : session.duration }, urgent);
    }, []);
    // Terminado: la película sale de la lista y la serie pasa al capítulo siguiente.
    const finish = React.useCallback((session) => {
        if (session === null || session.item === null || session.finished || session.played <= 0 || session.item.meta_type === 'tv' || !session.known) {
            return;
        }
        session.finished = true;
        if (session.next !== null) {
            yamboWatching.save({ ...session.next, position: 0, duration: 0 });
        } else {
            yamboWatching.remove(session.item.meta_id, session.item.meta_type);
        }
    }, []);
    const report = React.useCallback((position, duration) => {
        const session = sessionRef.current;
        // Sin `item` lo que suena puede ser todavía el capítulo anterior.
        if (session === null || session.item === null || seconds(position) === 0) {
            return;
        }
        const now = Date.now();
        // Tiempo visto de verdad: ni las pausas ni los saltos cuentan.
        if (session.position !== seconds(position)) {
            session.played += session.reportedAt === 0 ? 0 : Math.min(5, (now - session.reportedAt) / 1000);
            session.reportedAt = now;
        }
        session.position = seconds(position);
        session.duration = seconds(duration);
        const live = session.item.meta_type === 'tv';
        const nearEnd = !live && session.known && session.duration > 0 && session.position >= session.duration * FINISHED;
        if (session.finished) {
            // Volvió atrás después del final: se apunta otra vez, como si empezara.
            if (!nearEnd && session.position < session.finishedAt - 60) {
                session.finished = false;
                session.played = 0;
                session.savedPosition = null;
            }
            return;
        }
        if (nearEnd && session.played >= MIN_PLAYED) {
            session.finishedAt = session.position;
            finish(session);
        } else if (now - session.savedAt >= SAVE_EVERY * 1000) {
            commit(session);
        }
    }, []);
    const ended = React.useCallback(() => {
        if (sessionRef.current !== null) {
            sessionRef.current.finishedAt = sessionRef.current.position;
        }
        finish(sessionRef.current);
    }, []);

    React.useEffect(() => {
        if (key === null) {
            return undefined;
        }
        const session = { item: null, next: null, position: 0, duration: 0, played: 0, known: false, started: false, reportedAt: 0, savedPosition: null, savedAt: 0, finished: false, finishedAt: 0 };
        sessionRef.current = session;
        const onLeave = () => commit(session, true);
        const onVisibilityChange = () => {
            if (document.visibilityState === 'hidden') {
                onLeave();
            }
        };
        window.addEventListener('pagehide', onLeave);
        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => {
            window.removeEventListener('pagehide', onLeave);
            document.removeEventListener('visibilitychange', onVisibilityChange);
            commit(session);
            sessionRef.current = null;
        };
    }, [key]);
    // Al cambiar de capítulo el core enseña un rato la ficha y el vídeo del anterior.
    React.useEffect(() => {
        const session = sessionRef.current;
        if (session === null || meta === null || meta.id !== id || meta.type !== type || streamVideoId !== videoId || !TYPES.includes(meta.type) || typeof meta.name !== 'string' || meta.name.length === 0) {
            return;
        }
        const videos = Array.isArray(meta.videos) ? meta.videos : [];
        const current = videos.find((other) => other.id === videoId) || null;
        const next = meta.type === 'series' && current !== null ? findNextVideo(videos, current) : null;
        session.item = toItem(meta, current, videoId);
        // Sin saber qué capítulo es, tampoco se sabe si era el último.
        session.known = meta.type !== 'series' || current !== null;
        session.next = next !== null ? toItem(meta, next, next.id) : null;
    }, [key, meta, streamVideoId]);

    // Vídeo propio (milisegundos).
    React.useEffect(() => {
        if (video.state.time !== null) {
            report(video.state.time / 1000, video.state.duration / 1000);
        }
    }, [video.state.time, video.state.duration]);
    React.useEffect(() => {
        if (video.state.paused === true) {
            commit(sessionRef.current);
        }
    }, [video.state.paused]);

    // YouTube: no manda su avance hasta que recibe «listening».
    React.useEffect(() => {
        if (!embedIsYouTube || embedLoads === 0) {
            return undefined;
        }
        const { origin } = new URL(embedUrl);
        let attempts = 0;
        const listen = () => {
            const frame = embedFrameRef.current;
            if (frame && frame.contentWindow) {
                frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'yammbo', channel: 'widget' }), origin);
            }
            if (++attempts >= 20) {
                clearInterval(interval);
            }
        };
        const interval = setInterval(listen, 500);
        listen();
        const state = { time: 0, duration: 0 };
        const onMessage = (event) => {
            const frame = embedFrameRef.current;
            if (!frame || event.source !== frame.contentWindow || event.origin !== origin) {
                return;
            }
            let data = event.data;
            try {
                data = typeof data === 'string' ? JSON.parse(data) : data;
            } catch (_) {
                return;
            }
            const info = data && data.info && typeof data.info === 'object' ? data.info : null;
            if (info === null) {
                return;
            }
            clearInterval(interval);
            if (typeof info.duration === 'number') {
                state.duration = info.duration;
            }
            if (typeof info.currentTime === 'number') {
                state.time = info.currentTime;
                report(state.time, state.duration);
            }
            if (info.playerState === YOUTUBE_ENDED) {
                ended();
            }
        };
        window.addEventListener('message', onMessage);
        return () => {
            clearInterval(interval);
            window.removeEventListener('message', onMessage);
        };
    }, [embedUrl, embedIsYouTube, embedLoads]);

    // Desde dónde cargar el vídeo propio. Al conectar o soltar el Chromecast se
    // carga otra vez a mitad: ahí sigue por donde iba, no por donde empezó.
    const startAt = React.useCallback(() => {
        const session = sessionRef.current;
        const again = session !== null && session.started && session.position > 0;
        if (session !== null) {
            session.started = true;
        }
        return again && type !== 'tv' ? session.position : resume;
    }, [type, resume]);

    return { ready, resume, startAt, report, ended };
};

module.exports = useYamboWatching;
