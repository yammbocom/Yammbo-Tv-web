// Yammbo TV — Library component independiente de Stremio Cloud.
// Consume /api/app-tv/library (Laravel backend). Usa window.YAMBO_USER.id.

const React = require('react');
const classnames = require('classnames');
const { useTranslation } = require('react-i18next');
const { MainNavBars, MetaItem } = require('stremio/components');
// .library-container: la misma altura que las demás secciones (sin ella
// la barra de abajo bajaba en el iPhone al entrar en la biblioteca).
const styles = require('./styles');

const T = {
    en: {
        title: 'Your Library',
        empty_title: 'Your library is empty',
        empty_body: 'Browse the catalog and add titles to see them here.',
        browse: 'Browse catalog',
        remove: 'Remove',
        failed: 'Your library could not be loaded',
        retry: 'Try again',
        loading: 'Loading…',
        movies: 'Movies',
        series: 'Series',
        all: 'All',
    },
    es: {
        title: 'Mi Biblioteca',
        empty_title: 'Tu biblioteca está vacía',
        empty_body: 'Explora el catálogo y añade títulos para verlos aquí.',
        browse: 'Explorar catálogo',
        remove: 'Quitar',
        failed: 'No se pudo cargar tu biblioteca',
        retry: 'Reintentar',
        loading: 'Cargando…',
        movies: 'Películas',
        series: 'Series',
        all: 'Todo',
    },
    pt: {
        title: 'Sua Biblioteca',
        empty_title: 'Sua biblioteca está vazia',
        empty_body: 'Explore o catálogo e adicione títulos para vê-los aqui.',
        browse: 'Explorar catálogo',
        remove: 'Remover',
        failed: 'Não foi possível carregar sua biblioteca',
        retry: 'Tentar novamente',
        loading: 'Carregando…',
        movies: 'Filmes',
        series: 'Séries',
        all: 'Tudo',
    },
    fr: {
        title: 'Votre bibliothèque',
        empty_title: 'Votre bibliothèque est vide',
        empty_body: 'Parcourez le catalogue et ajoutez des titres pour les voir ici.',
        browse: 'Parcourir le catalogue',
        remove: 'Supprimer',
        failed: 'Impossible de charger votre bibliothèque',
        retry: 'Réessayer',
        loading: 'Chargement…',
        movies: 'Films',
        series: 'Séries',
        all: 'Tout',
    },
};

const useYamboLocale = () => {
    const { i18n } = useTranslation();
    const raw = (i18n && i18n.language) ? i18n.language
        : ((typeof window !== 'undefined' && window.YAMBO_USER && window.YAMBO_USER.locale) || 'en');
    const short = String(raw).split('-')[0].toLowerCase();
    return T[short] ? short : 'en';
};

const YamboLibrary = () => {
    const locale = useYamboLocale();
    const tr = T[locale];

    const [items, setItems] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [failed, setFailed] = React.useState(false);
    const [filter, setFilter] = React.useState('all');
    const [userId, setUserId] = React.useState(
        (typeof window !== 'undefined' && window.YAMBO_USER && window.YAMBO_USER.id) || 0
    );

    // Fallback: if window.YAMBO_USER wasn't injected (stale SW), fetch from backend
    React.useEffect(function () {
        if (userId) return;
        fetch('/api/app-tv/whoami', { credentials: 'same-origin', headers: { 'Accept': 'application/json' } })
            .then(function (r) { return r.json(); })
            .then(function (d) {
                if (d && d.user && d.user.id) {
                    window.YAMBO_USER = d.user;
                    setUserId(d.user.id);
                } else {
                    setLoading(false);
                }
            }).catch(function () { setLoading(false); });
    }, [userId]);

    // Peticiones en vuelo: solo cuenta la última, y nunca vuelve a enseñar un
    // título que se está quitando.
    const lastRequest = React.useRef(0);
    const fetching = React.useRef(false);
    const removing = React.useRef(new Set());

    const fetchLibrary = React.useCallback(() => {
        if (!userId) return;
        const request = ++lastRequest.current;
        fetching.current = true;
        fetch('/api/app-tv/library?user_id=' + userId, {
            credentials: 'same-origin',
            headers: { 'Accept': 'application/json' }
        }).then(function (r) {
            if (!r.ok) throw new Error('library ' + r.status);
            return r.json();
        }).then(function (data) {
            if (request !== lastRequest.current) return;
            fetching.current = false;
            setItems((data.items || []).filter(function (item) { return !removing.current.has(item.id); }));
            setFailed(false);
            setLoading(false);
        }).catch(function () {
            if (request !== lastRequest.current) return;
            fetching.current = false;
            setFailed(true);
            setLoading(false);
        });
    }, [userId]);

    React.useEffect(fetchLibrary, [fetchLibrary]);

    // La vista sigue montada debajo de la ficha: al volver se pide la lista otra
    // vez, por si allí se añadió o se quitó algo.
    React.useEffect(function () {
        const onHashChange = function () {
            if (window.location.hash.startsWith('#/library')) fetchLibrary();
        };
        window.addEventListener('hashchange', onHashChange);
        return function () { window.removeEventListener('hashchange', onHashChange); };
    }, [fetchLibrary]);

    const retry = React.useCallback(function () {
        setFailed(false);
        setLoading(true);
        fetchLibrary();
    }, [fetchLibrary]);

    // Se quita de la vista al momento; si el servidor falla, se vuelve a pedir la lista.
    const remove = React.useCallback(function (item) {
        const toggle = function () {
            return fetch('/api/app-tv/library/toggle', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: userId,
                    meta_id: item.meta_id,
                    meta_type: item.meta_type,
                    meta_name: item.name
                })
            }).then(function (r) {
                if (!r.ok) throw new Error('toggle ' + r.status);
                return r.json();
            });
        };

        removing.current.add(item.id);
        setItems(function (current) { return current.filter(function (other) { return other.id !== item.id; }); });
        toggle()
            // El servidor alterna: si ya estaba quitado (en otra pestaña o en la
            // ficha) lo acaba de añadir de nuevo, y hay que deshacerlo.
            .then(function (result) { return result.action === 'added' ? toggle() : result; })
            .then(function () { return fetching.current; }, function () { return true; })
            .then(function (reload) {
                removing.current.delete(item.id);
                if (reload) fetchLibrary();
            });
    }, [userId, fetchLibrary]);

    const shown = filter === 'all' ? items : items.filter(function (item) { return item.meta_type === filter; });

    return (
        <MainNavBars className={styles['library-container']} route={'library'}>
            <div className={styles['yammbo-library']}>
                <div className={styles['header']}>
                    <h1 className={styles['title']}>{tr.title}</h1>
                    <div className={styles['filters']}>
                        {['all', 'movie', 'series'].map(function (f) {
                            const label = f === 'all' ? tr.all : (f === 'movie' ? tr.movies : tr.series);
                            return (
                                <button
                                    key={f}
                                    type={'button'}
                                    className={classnames(styles['filter'], { [styles['selected']]: filter === f })}
                                    aria-pressed={filter === f}
                                    onClick={function () { setFilter(f); }}>
                                    {label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {loading ? (
                    <div className={styles['empty']}>{tr.loading}</div>
                ) : failed && items.length === 0 ? (
                    <div className={styles['empty']}>
                        <h2 className={styles['empty-title']}>{tr.failed}</h2>
                        <button type={'button'} className={styles['empty-button']} onClick={retry}>{tr.retry}</button>
                    </div>
                ) : shown.length === 0 ? (
                    <div className={styles['empty']}>
                        <h2 className={styles['empty-title']}>{tr.empty_title}</h2>
                        <p className={styles['empty-body']}>{tr.empty_body}</p>
                        {/* Yammbo: marca negro + blanco, botón blanco con texto negro. */}
                        <a href={'#/discover'} className={styles['empty-button']}>{tr.browse}</a>
                    </div>
                ) : (
                    <div className={styles['grid']}>
                        {shown.map(function (item) {
                            return (
                                <MetaItem
                                    key={item.id}
                                    type={item.meta_type}
                                    name={item.name}
                                    poster={item.poster}
                                    posterShape={'poster'}
                                    deepLinks={{ metaDetailsVideos: '#/detail/' + item.meta_type + '/' + encodeURIComponent(item.meta_id) }}
                                    dismissTitle={tr.remove}
                                    onDismissClick={function (event) {
                                        event.nativeEvent.selectPrevented = true;
                                        remove(item);
                                    }}
                                />
                            );
                        })}
                    </div>
                )}
            </div>
        </MainNavBars>
    );
};

module.exports = YamboLibrary;
