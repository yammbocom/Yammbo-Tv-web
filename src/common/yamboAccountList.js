// Yammbo TV: lista guardada en la cuenta (Mi Biblioteca, Continuar viendo).
// Los cambios se ven al momento y luego se mandan al servidor en orden; si uno
// falla, se vuelve a pedir la lista. Se guarda una copia en el navegador para
// pintar sin esperar a la red. `before(post)`: lo que haya que mandar antes de
// pedir la lista por primera vez.

const React = require('react');
const { getYamboUserSync } = require('./useYamboUser');

const JSON_HEADERS = { 'Accept': 'application/json', 'Content-Type': 'application/json' };

const createAccountList = ({ url, storageKey, before }) => {
    // status: 'loading' (sin lista), 'ready', 'failed' (sin lista y sin red), 'guest' (sin sesión)
    let state = { items: [], status: 'loading' };
    let version = 0;
    let pending = 0;
    let tail = Promise.resolve();
    let loading = null;
    const listeners = new Set();

    const userId = () => {
        const user = getYamboUserSync();
        return user && user.id ? user.id : null;
    };
    try {
        const stored = JSON.parse(window.localStorage.getItem(storageKey));
        if (stored && stored.user_id === userId() && userId() !== null && Array.isArray(stored.items)) {
            state = { items: stored.items, status: 'ready' };
        }
    } catch (_) { /* sin copia: se espera a la red */ }

    const setState = (next) => {
        state = next;
        try {
            if (state.status === 'guest') {
                window.localStorage.removeItem(storageKey);
            } else if (state.status === 'ready' && userId() !== null) {
                window.localStorage.setItem(storageKey, JSON.stringify({ user_id: userId(), items: state.items }));
            }
        } catch (_) { /* almacenamiento lleno o bloqueado: solo se pierde la copia */ }
        listeners.forEach((listener) => listener());
    };

    const post = (path, body, keepalive) => fetch(url + path, {
        method: 'POST',
        credentials: 'same-origin',
        headers: JSON_HEADERS,
        body: JSON.stringify(body),
        keepalive: !!keepalive
    }).then((response) => response.ok ? response.json() : Promise.reject(new Error(String(response.status))));

    const fetchItems = () => {
        // Con un cambio a medio mandar, el servidor aún contestaría la lista vieja.
        const settled = () => pending > 0 ? tail.then(settled) : null;
        return Promise.resolve(before ? before(post) : null).then(settled).then(() => {
            const requested = version;
            return fetch(url, { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } })
                .then((response) => {
                    if (response.status === 401) {
                        return null;
                    }
                    return response.ok ? response.json() : Promise.reject(new Error(String(response.status)));
                })
                .then((data) => {
                    // Algo cambió mientras se pedía: esta respuesta ya es vieja.
                    if (requested !== version) {
                        return fetchItems();
                    }
                    if (data === null) {
                        setState({ items: [], status: 'guest' });
                    } else if (Array.isArray(data.items)) {
                        setState({ items: data.items, status: 'ready' });
                    } else {
                        throw new Error('bad list');
                    }
                    return state;
                });
        });
    };

    const load = () => {
        if (loading === null) {
            loading = fetchItems()
                .catch(() => {
                    if (state.status !== 'ready') {
                        setState({ items: state.items, status: 'failed' });
                    }
                    return state;
                })
                .finally(() => {
                    loading = null;
                });
        }
        return loading;
    };

    // `urgent`: la página se está cerrando, no se puede esperar a la petición anterior.
    const change = (update, path, body, urgent) => {
        version++;
        setState({ ...state, items: update(state.items) });
        const send = () => post(path, body, urgent);
        const request = urgent || pending === 0 ? send() : tail.then(send);
        pending++;
        const settled = request.then(() => null, () => null).then(() => {
            pending--;
        });
        tail = Promise.all([tail, settled]).then(() => null);
        request.catch(() => load());
        return request;
    };

    const subscribe = (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    };

    const useList = (selector) => React.useSyncExternalStore(subscribe, () => selector ? selector(state) : state);

    // Pide la lista al entrar en la pantalla, al volver a ella y al volver a la pestaña.
    const useRefresh = (active) => {
        React.useEffect(() => {
            if (!active) {
                return undefined;
            }
            load();
            const onVisibilityChange = () => {
                if (document.visibilityState === 'visible') {
                    load();
                }
            };
            document.addEventListener('visibilitychange', onVisibilityChange);
            return () => document.removeEventListener('visibilitychange', onVisibilityChange);
        }, [active]);
    };

    return { getState: () => state, load, change, useList, useRefresh };
};

module.exports = createAccountList;
