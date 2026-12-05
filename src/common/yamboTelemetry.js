// Yammbo TV: telemetría de uso de la web/PWA hacia POST /api/app-tv/telemetry.
// - Autenticación por la cookie de sesión del mismo origen (sin token en el código).
// - Solo funciona con usuario (window.YAMBO_USER); un invitado (401) la apaga hasta recargar.
// - Cola en memoria + localStorage (máx. 200), envío en lotes de <=50 cada 30 s, al
//   ocultar la página y en pagehide. Nunca lanza ni escribe en la consola.

const yamboIsIOS = require('./yamboIsIOS');
const { getYamboUserSync } = require('./useYamboUser');

const ENDPOINT = '/api/app-tv/telemetry';
const KEY_INSTALL = 'yambo.install_id';
const KEY_QUEUE = 'yambo.telemetry_q';
const KEY_QUEUE_USER = 'yambo.telemetry_uid';
const MAX_QUEUE = 200;
const BATCH = 50;
const FLUSH_MS = 30000;
const HEARTBEAT_SECS = 60;
const REOPEN_AFTER_MS = 30 * 60 * 1000;

let queue = [];
let started = false;
let disabled = false;
let sending = false;
// Eventos del fetch en vuelo: el beacon de flushNow no los repite y la respuesta
// del fetch borra exactamente esos (por identidad, no por posición en la cola).
let inflight = new Set();
let hiddenAt = 0;
let lastScreen = null;
let device = null;
let session = null;
let ticker = null;

// ---- Almacenamiento -------------------------------------------------------

function lsGet(key) {
    try { return window.localStorage.getItem(key); } catch { return null; }
}

function lsSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch { /* sin almacenamiento */ }
}

let queueUid = null;

function persist() {
    // Otra pestaña con otra cuenta ya es dueña de la cola guardada: no se pisa.
    if (queueUid !== null && lsGet(KEY_QUEUE_USER) !== queueUid) return;
    lsSet(KEY_QUEUE, JSON.stringify(queue));
}

function uuid() {
    try {
        if (window.crypto && typeof window.crypto.randomUUID === 'function') {
            return window.crypto.randomUUID();
        }
    } catch { /* respaldo */ }
    const bytes = new Uint8Array(16);
    try { window.crypto.getRandomValues(bytes); } catch {
        for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.prototype.map.call(bytes, function (b) { return (b + 0x100).toString(16).slice(1); }).join('');

    return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
}

function installId() {
    let id = lsGet(KEY_INSTALL);
    if (!id || !/^[A-Za-z0-9._:-]{1,64}$/.test(id)) {
        id = uuid();
        lsSet(KEY_INSTALL, id);
    }

    return id;
}

// ---- Dispositivo ----------------------------------------------------------

function detectOs(ua) {
    if (yamboIsIOS()) {
        return /iPad/.test(ua) || /Macintosh/.test(ua) ? 'ipados' : 'ios';
    }
    if (/Android/.test(ua)) return 'android';
    if (/Windows/.test(ua)) return 'windows';
    if (/Macintosh|Mac OS X/.test(ua)) return 'macos';
    if (/Linux|X11|CrOS/.test(ua)) return 'linux';

    return 'other';
}

function detectOsVersion(ua) {
    let m = /OS (\d+)[_.](\d+)/.exec(ua);
    if (m && /iPhone|iPad|iPod/.test(ua)) return m[1] + '.' + m[2];
    m = /Android (\d+(?:\.\d+)?)/.exec(ua);

    return m ? m[1] : null;
}

function detectBrowser(ua) {
    if (/EdgA?\/|EdgiOS\//.test(ua)) return 'edge';
    if (/OPR\/|Opera/.test(ua)) return 'other';
    if (/SamsungBrowser/.test(ua)) return 'samsung';
    if (/Firefox\/|FxiOS\//.test(ua)) return 'firefox';
    if (/Chrome\/|CriOS\//.test(ua)) return 'chrome';
    if (/Safari\//.test(ua)) return 'safari';

    return 'other';
}

// Misma lógica que usePWA: navigator.standalone (iOS) o display-mode (Android/escritorio).
function detectDisplayMode() {
    try {
        if (window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches) {
            return 'standalone';
        }
    } catch { /* sin matchMedia */ }

    return 'browser';
}

function getDevice() {
    if (device) return device;
    const nav = window.navigator || {};
    const ua = nav.userAgent || '';
    device = {
        id: installId(),
        platform: 'web',
        app_version: process.env.VERSION || null,
        os: detectOs(ua),
        os_version: detectOsVersion(ua),
        browser: detectBrowser(ua),
        display_mode: detectDisplayMode(),
        locale: nav.language || null,
        screen: window.screen ? window.screen.width + 'x' + window.screen.height : null,
        model: null,
        manufacturer: null
    };
    // Modelo (Android Chrome): llega después y sin bloquear.
    try {
        if (nav.userAgentData && typeof nav.userAgentData.getHighEntropyValues === 'function') {
            nav.userAgentData.getHighEntropyValues(['model', 'platformVersion']).then(function (v) {
                if (v && v.model) device.model = v.model;
                if (device.os === 'android' && v && v.platformVersion) device.os_version = String(v.platformVersion).split('.')[0];
            }).catch(function () { /* sin modelo */ });
        }
    } catch { /* ignorar */ }

    return device;
}

// ---- Cola y envío ---------------------------------------------------------

function hasUser() {
    const u = getYamboUserSync();

    return !!(u && u.id);
}

function track(type, data) {
    try {
        if (disabled || !started || !hasUser()) return;
        const ev = Object.assign({ type: type, at: new Date().toISOString() }, data || {});
        queue.push(ev);
        if (queue.length > MAX_QUEUE) queue.splice(0, queue.length - MAX_QUEUE);
        persist();
    } catch { /* nunca romper la app */ }
}

function body(events) {
    return JSON.stringify({ device: getDevice(), events: events });
}

function sent(batch) {
    const done = new Set(batch);
    queue = queue.filter(function (e) { return !done.has(e); });
    persist();
}

function pending() {
    return inflight.size === 0 ? queue : queue.filter(function (e) { return !inflight.has(e); });
}

function disable() {
    disabled = true;
    queue = [];
    persist();
    stopFlushTimer();
}

// Envío normal (cada 30 s): fetch, para poder leer el 401 de un invitado.
function flush() {
    if (disabled || sending || queue.length === 0 || !hasUser()) return;
    const batch = queue.slice(0, BATCH);
    sending = true;
    inflight = new Set(batch);
    try {
        window.fetch(ENDPOINT, {
            method: 'POST',
            credentials: 'same-origin',
            keepalive: true,
            headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
            body: body(batch)
        }).then(function (r) {
            sending = false;
            inflight = new Set();
            if (r.status === 401) disable();
            else if (r.ok || r.status === 422 || r.status === 413) sent(batch);
        }).catch(function () {
            sending = false;
            inflight = new Set();
        });
    } catch {
        sending = false;
        inflight = new Set();
    }
}

// Al ocultar la página: sendBeacon (no se cancela al cerrar); si no lo acepta, fetch keepalive.
function flushNow() {
    if (disabled || !hasUser()) return;
    flushPartialHeartbeat();
    for (let i = 0; i < 4; i++) {
        const batch = pending().slice(0, BATCH);
        if (batch.length === 0) return;
        const payload = body(batch);
        let ok = false;
        try {
            ok = !!(window.navigator.sendBeacon && window.navigator.sendBeacon(ENDPOINT, new Blob([payload], { type: 'application/json' })));
        } catch { ok = false; }
        if (!ok) {
            flush();
            return;
        }
        sent(batch);
    }
}

let flushTimer = null;

function startFlushTimer() {
    if (flushTimer === null) flushTimer = window.setInterval(flush, FLUSH_MS);
}

function stopFlushTimer() {
    if (flushTimer !== null) {
        window.clearInterval(flushTimer);
        flushTimer = null;
    }
}

// ---- Pantallas ------------------------------------------------------------

// Ruta del HashRouter -> nombre de pantalla; null = no se registra aquí (la ficha usa view_meta).
function screenName(hash) {
    const path = String(hash || '').replace(/^#/, '').split('?')[0].replace(/\/+$/, '') || '/';
    if (/^\/(?:metadetails|detail)\//.test(path)) return null;
    if (path === '/' || path === '/board' || /^\/discover/.test(path)) return 'home';
    if (/^\/(?:library|continuewatching)/.test(path)) return 'library';
    if (/^\/(?:tv|calendar)/.test(path)) return 'live';
    if (/^\/podcasts/.test(path)) return 'podcasts';
    if (/^\/account/.test(path)) return 'profile';
    if (/^\/search/.test(path)) return 'search';
    if (/^\/(?:settings|addons)/.test(path)) return 'settings';
    if (/^\/player\//.test(path)) return 'player';

    return 'other';
}

function onRoute() {
    const name = screenName(window.location.hash);
    const key = name === null ? '#meta' : name;
    if (key === lastScreen) return;
    lastScreen = key;
    if (name !== null) track('screen', { name: name });
}

// ---- Reproducción ---------------------------------------------------------

function kindFromType(type) {
    if (type === 'movie' || type === 'series' || type === 'podcast') return type;
    if (type === 'tv' || type === 'channel') return 'live';

    return null;
}

function contentPayload(c) {
    const out = { id: c.id };
    if (c.title) out.title = c.title;
    if (c.kind) out.kind = c.kind;
    if (c.episode) out.episode = c.episode;

    return out;
}

// Acumula los segundos realmente reproducidos desde la última lectura.
function accumulate() {
    if (!session) return;
    const now = Date.now();
    // El embed (iframe) no deja ver si reproduce: cuenta el tiempo con la pestaña visible.
    if (session.playing && (!session.embed || document.visibilityState === 'visible')) {
        session.acc += Math.min(now - session.last, 15000) / 1000;
    }
    session.last = now;
}

function emitHeartbeat() {
    const secs = Math.min(3600, Math.floor(session.acc));
    if (secs < 1) return;
    session.acc -= secs;
    track('play_heartbeat', { content: contentPayload(session.content), secs: secs });
}

function flushPartialHeartbeat() {
    if (!session || !session.started) return;
    accumulate();
    if (session.acc >= 5) emitHeartbeat();
}

function tick() {
    if (!session) return;
    accumulate();
    if (session.acc >= HEARTBEAT_SECS) emitHeartbeat();
}

function stopTicker() {
    if (ticker !== null) {
        window.clearInterval(ticker);
        ticker = null;
    }
}

// content: {id, title, kind, episode}; playing: el vídeo avanza de verdad (no pausa ni buffering).
// embed: reproductor en iframe; "playing" = el iframe cargó y solo suma con la pestaña visible.
function playUpdate(content, playing, embed) {
    try {
        if (!content || !content.id) return;
        if (session && session.content.id !== content.id) playEnd('stopped');
        if (!session) {
            if (!playing) return;
            session = { content: Object.assign({}, content), playing: true, embed: !!embed, acc: 0, last: Date.now(), started: true };
            track('play_start', { content: contentPayload(session.content) });
            if (ticker === null) ticker = window.setInterval(tick, 1000);

            return;
        }
        accumulate();
        session.content = Object.assign({}, session.content, content);
        session.playing = !!playing;
        session.embed = !!embed;
    } catch { /* ignorar */ }
}

function playEnd(reason) {
    try {
        if (!session) return;
        accumulate();
        const s = session;
        session = null;
        stopTicker();
        track('play_end', {
            content: contentPayload(s.content),
            secs: Math.min(3600, Math.round(s.acc)),
            reason: reason || 'stopped'
        });
    } catch { /* ignorar */ }
}

function trackError(code, message) {
    track('error', { code: String(code || 'error').slice(0, 40), message: String(message || '').slice(0, 200) });
}

// ---- Arranque -------------------------------------------------------------

function start() {
    try {
        if (started || disabled || typeof window === 'undefined' || !hasUser()) return;
        started = true;
        const uid = String(getYamboUserSync().id);
        queueUid = uid;
        // La cola guardada de otra cuenta no se envía con esta sesión.
        if (lsGet(KEY_QUEUE_USER) === uid) {
            try {
                const saved = JSON.parse(lsGet(KEY_QUEUE) || '[]');
                if (Array.isArray(saved)) queue = saved.slice(-MAX_QUEUE);
            } catch { queue = []; }
        } else {
            lsSet(KEY_QUEUE_USER, uid);
            queue = [];
        }
        getDevice();
        track('app_open');
        onRoute();
        window.addEventListener('hashchange', onRoute);
        document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'hidden') {
                hiddenAt = Date.now();
                flushNow();
            } else if (hiddenAt > 0) {
                if (Date.now() - hiddenAt > REOPEN_AFTER_MS) track('app_open');
                hiddenAt = 0;
            }
        });
        window.addEventListener('pagehide', flushNow);
        startFlushTimer();
        flush();
    } catch { /* nunca romper la app */ }
}

module.exports = {
    start: start,
    track: track,
    flush: flush,
    kindFromType: kindFromType,
    playUpdate: playUpdate,
    playEnd: playEnd,
    trackError: trackError
};
