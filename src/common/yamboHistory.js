// Yammbo TV: navegación por hash sin apilar entradas en el historial.
//
// Cada `window.location = '#/...'` añade una entrada. Cambiar de pestaña o de
// filtro (tipo, catálogo, género) apilaba una por toque, y en el móvil el botón
// atrás tenía que deshacerlas una a una: "hay que darle 2 o 3 veces".

// Rutas raíz: las pestañas de la barra de navegación.
const ROOT_ROUTE = /^#?\/?(?:(?:board|tv|discover|library|addons|settings|search|podcasts|account)(?:\/.*)?)?(?:\?.*)?$/;
const HOME_ROUTE = /^#?\/?(?:board)?(?:\?.*)?$/;

const isRootRoute = (hash) => ROOT_ROUTE.test(hash);
const isHomeRoute = (hash) => HOME_ROUTE.test(hash);

// Marca cada entrada nueva del historial con
// {yamboEntry, yamboFromHome, yamboDepth, yamboParent, yamboRootFromHome}.
// Una entrada con `state === null` en un `hashchange` es nueva (push); una ya
// marcada es una vuelta atrás/adelante. Así la marca de "vengo del inicio" la
// lleva cualquier camino que salga del inicio (barra de búsqueda, menú,
// atajos de teclado), no solo la barra de pestañas.
// Profundidad: 0 = inicio; cada entrada apilada suma 1 a la anterior. Así una
// subpágina empujada desde una pestaña (Mi cuenta → Biblioteca, Podcasts →
// ficha) sabe cuántas entradas hay que deshacer para volver a la pestaña o al
// inicio. `yamboParent` es el hash de la entrada anterior;
// `yamboRootFromHome` dice si la cadena de entradas arrancó en el inicio.
let lastHash = typeof window !== 'undefined' ? (window.location.hash || '#/') : '#/';
let lastDepth = 0;
let lastChainFromHome = false;
const markEntry = (state) => {
    window.history.replaceState(state, '');
};
// Estado de la entrada actual, para los datos de la "entrada anterior".
const trackEntry = (current) => {
    const state = window.history.state || {};
    lastDepth = isHomeRoute(current) ? 0 : (state.yamboDepth ?? 0);
    lastChainFromHome = !isHomeRoute(current) && !!(state.yamboFromHome || state.yamboRootFromHome);
    lastHash = current;
};
if (typeof window !== 'undefined') {
    if (window.history.state === null) {
        markEntry({
            yamboEntry: true,
            yamboFromHome: false,
            yamboDepth: isHomeRoute(lastHash) ? 0 : 1,
            yamboParent: null,
            yamboRootFromHome: false
        });
    }
    trackEntry(lastHash);
    window.addEventListener('hashchange', () => {
        const current = window.location.hash || '#/';
        if (window.history.state === null) {
            const home = isHomeRoute(current);
            markEntry({
                yamboEntry: true,
                yamboFromHome: isHomeRoute(lastHash) && !home && isRootRoute(current),
                yamboDepth: home ? 0 : lastDepth + 1,
                yamboParent: lastHash,
                yamboRootFromHome: !home && (isHomeRoute(lastHash) || lastChainFromHome)
            });
        }
        trackEntry(current);
    });
    // En una ficha el servidor pone ?ver=tipo/id en la URL (shareSync, con
    // replaceState). Al volver atrás desde o hacia esa entrada cambia algo más
    // que el "#", y Chrome entonces solo dispara `popstate`, no `hashchange`:
    // el router (que solo escucha `hashchange`) no se enteraba, la pantalla no
    // cambiaba y había que pulsar atrás una y otra vez hasta salir del sitio.
    // Si tras el popstate el hash cambió y no llegó el evento nativo, se emite.
    window.addEventListener('popstate', () => {
        const oldURL = window.location.href.replace(/#.*$/, '') + lastHash;
        setTimeout(() => {
            const current = window.location.hash || '#/';
            if (current !== lastHash) {
                window.dispatchEvent(new HashChangeEvent('hashchange', { oldURL, newURL: window.location.href }));
            }
        }, 30);
    });
}

// Como `location.replace(href)`, pero conservando `history.state` (ahí va la
// marca de "vengo del inicio"). replaceState no dispara `hashchange`, y el
// router vive de ese evento, así que se emite a mano.
const replaceHash = (href) => {
    const url = new URL(href, window.location.href);
    if (url.href === window.location.href) {
        return;
    }
    const oldURL = window.location.href;
    window.history.replaceState(window.history.state, '', url.href);
    window.dispatchEvent(new HashChangeEvent('hashchange', { oldURL, newURL: url.href }));
};

// Vuelve `steps` entradas atrás y, cuando el navegador aterriza (popstate, o
// 300 ms si no llega), ejecuta `action` una sola vez.
// Yammbo: mientras un `history.go()` propio está en vuelo, el estado aún es el
// de la entrada profunda; un segundo toque lanzaría otro `go()` y podría sacar
// al usuario del sitio. Se ignoran los toques hasta que llega el `popstate`
// (o, si nunca llega, hasta 1 s después).
let pendingTimer = null;
const setPending = (on) => {
    clearTimeout(pendingTimer);
    pendingTimer = on ? setTimeout(() => setPending(false), 1000) : null;
};
const isPending = () => pendingTimer !== null;
if (typeof window !== 'undefined') {
    window.addEventListener('popstate', () => setPending(false));
}
const goBack = (steps) => {
    setPending(true);
    window.history.go(-steps);
};

// Retrocede `steps` entradas y, al aterrizar (popstate), ejecuta `action`.
// Sin popstate en 1 s no se hace nada: reemplazar a ciegas pisaría la entrada
// profunda si el popstate solo llega tarde.
const goBackThen = (steps, action) => {
    let done = false;
    const run = () => {
        window.removeEventListener('popstate', run);
        clearTimeout(timer);
        if (done) {
            return;
        }
        done = true;
        action();
    };
    const timer = setTimeout(() => {
        done = true;
        window.removeEventListener('popstate', run);
    }, 1000);
    window.addEventListener('popstate', run);
    goBack(steps);
};

// Clic en una pestaña. Deja el historial como en una app: [inicio, pestaña].
// Desde el inicio se apila una entrada; entre pestañas se reemplaza; volver al
// inicio desde una pestaña que salió de él deshace las entradas apiladas.
// Con subpáginas (profundidad >= 2) se vuelve a la pestaña de profundidad 1 en
// vez de apilar/reemplazar sobre la subpágina. Devuelve true si se encargó de
// la navegación (el llamador hace preventDefault).
const navigateTab = (href) => {
    if (typeof href !== 'string' || !href.startsWith('#')) {
        return false;
    }
    const current = window.location.hash || '#/';
    if (!isRootRoute(current)) {
        return false;
    }
    if (current === href || isPending()) {
        return true;
    }
    if (isHomeRoute(current)) {
        // La marca la pone el listener de `hashchange`.
        window.location.href = href;
        return true;
    }
    const state = window.history.state || {};
    const fromHome = !!state.yamboFromHome;
    const depth = typeof state.yamboDepth === 'number' ? state.yamboDepth : (fromHome ? 1 : 0);
    const cameFromHome = (depth === 1 && fromHome) || (depth > 1 && !!state.yamboRootFromHome);
    if (isHomeRoute(href) && depth >= 1 && cameFromHome) {
        goBack(depth);
        return true;
    }
    if (depth >= 2 && href === state.yamboParent) {
        goBack(1);
        return true;
    }
    if (depth >= 2 && isRootRoute(href)) {
        goBackThen(depth - 1, () => {
            if ((window.location.hash || '#/') !== href) {
                replaceHash(href);
            }
        });
        return true;
    }
    replaceHash(href);
    return true;
};

module.exports = {
    isRootRoute,
    isHomeRoute,
    replaceHash,
    navigateTab
};
