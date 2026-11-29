// Yammbo Tv: sección "Podcasts" (#/podcasts), una pestaña de la barra.
//
// Lee la API de Laravel del mismo origen (/api/app-tv/podcasts/*), sin pasar
// por el core: filas por categoría, búsqueda y ficha con sus episodios. Un
// episodio se reproduce en un iframe de YouTube (nocookie) fijo arriba de la
// ficha. Los podcasts son gratis: aquí no hay aviso "Hazte Premium".
//
// 🚨 El iframe nunca va con display:none (YouTube lo silencia): cuando no suena
// nada se quita del DOM.

const React = require('react');
const classnames = require('classnames');
const { useTranslation } = require('react-i18next');
const { default: Icon } = require('@stremio/stremio-icons/react');
const { MainNavBars } = require('stremio/components');
const styles = require('./styles');

const API = '/api/app-tv/podcasts';
const SEARCH_MIN = 2;
const SEARCH_DELAY = 400;
const EPISODES_PAGE = 50;
const DESCRIPTION_LIMIT = 220;
const STORAGE_KEY = 'yamboPodcastsQuery';
const PODCAST_ID = /^MPSP[\w-]{8,80}$/;
const VIDEO_ID = /^[\w-]{11}$/;
const MAX_CACHE = 100;

const T = {
    es: { title: 'Podcasts', search: 'Buscar podcasts', clear: 'Borrar', noResults: 'Sin resultados', error: 'No se pudo cargar.', retry: 'Reintentar', back: 'Volver', more: 'Ver más', less: 'Ver menos', episodes: 'Episodios', moreEpisodes: 'Mostrar más episodios', close: 'Cerrar', notFound: 'Podcast no encontrado', noEpisodes: 'Este podcast no tiene episodios.' },
    en: { title: 'Podcasts', search: 'Search podcasts', clear: 'Clear', noResults: 'No results', error: 'Could not be loaded.', retry: 'Retry', back: 'Back', more: 'See more', less: 'See less', episodes: 'Episodes', moreEpisodes: 'Show more episodes', close: 'Close', notFound: 'Podcast not found', noEpisodes: 'This podcast has no episodes.' },
    pt: { title: 'Podcasts', search: 'Buscar podcasts', clear: 'Limpar', noResults: 'Sem resultados', error: 'Não foi possível carregar.', retry: 'Tentar de novo', back: 'Voltar', more: 'Ver mais', less: 'Ver menos', episodes: 'Episódios', moreEpisodes: 'Mostrar mais episódios', close: 'Fechar', notFound: 'Podcast não encontrado', noEpisodes: 'Este podcast não tem episódios.' },
    fr: { title: 'Podcasts', search: 'Rechercher des podcasts', clear: 'Effacer', noResults: 'Aucun résultat', error: 'Impossible de charger.', retry: 'Réessayer', back: 'Retour', more: 'Voir plus', less: 'Voir moins', episodes: 'Épisodes', moreEpisodes: 'Afficher plus d\'épisodes', close: 'Fermer', notFound: 'Podcast introuvable', noEpisodes: 'Ce podcast n\'a aucun épisode.' },
};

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
            .catch(() => {
                if (!controller.signal.aborted) {
                    setState({ url, data: null, error: true });
                }
            });
        return () => controller.abort();
    }, [url, attempt]);
    const retry = React.useCallback(() => setAttempt((n) => n + 1), []);
    return [state.url === url && url ? state : { url, data: null, error: false }, retry];
};

const useDebounced = (value, delay) => {
    const [debounced, setDebounced] = React.useState(value);
    React.useEffect(() => {
        const timeout = setTimeout(() => setDebounced(value), delay);
        return () => clearTimeout(timeout);
    }, [value, delay]);
    return debounced;
};

const toCover = (value) => typeof value === 'string' && /^https?:\/\//.test(value) ? value : null;
const toText = (value) => typeof value === 'string' ? value : '';

const toItems = (list) => Array.isArray(list) ?
    list
        .filter((item) => item && typeof item.id === 'string' && PODCAST_ID.test(item.id))
        .map((item) => ({ id: item.id, title: toText(item.title), author: toText(item.author), cover: toCover(item.cover) }))
    :
    [];

const toRows = (data) => Array.isArray(data && data.rows) ?
    data.rows
        .map((row) => ({ title: toText(row && row.title), items: toItems(row && row.items) }))
        .filter((row) => row.items.length > 0)
    :
    [];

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
        episodes: Array.isArray(podcast.episodes) ?
            podcast.episodes
                .filter((episode) => episode && typeof episode.id === 'string' && VIDEO_ID.test(episode.id))
                .map((episode) => ({
                    id: episode.id,
                    title: toText(episode.title),
                    date: toText(episode.date),
                    duration: toText(episode.duration)
                }))
            :
            []
    };
};

const readStoredQuery = () => {
    try {
        return window.sessionStorage.getItem(STORAGE_KEY) || '';
    } catch (_) {
        return '';
    }
};
const storeQuery = (query) => {
    try {
        window.sessionStorage.setItem(STORAGE_KEY, query);
    } catch (_) {
        // Sin sessionStorage: no se recuerda la búsqueda.
    }
};

// Si la ficha se abrió desde la lista, "Volver" retrocede en el historial (no
// apila otra entrada de la lista); si se abrió por enlace directo, va a la lista.
let openedFromList = false;

const Cover = ({ src, className }) => {
    const [failed, setFailed] = React.useState(false);
    React.useEffect(() => setFailed(false), [src]);
    return (
        <div className={classnames(styles['cover'], className)}>
            {
                src && !failed ?
                    <img className={styles['cover-image']} src={src} alt={' '} loading={'lazy'} decoding={'async'} draggable={false} onError={() => setFailed(true)} />
                    :
                    null
            }
        </div>
    );
};

const Card = React.memo(({ item }) => {
    const onClick = React.useCallback(() => {
        openedFromList = true;
    }, []);
    return (
        <a className={styles['card']} href={`#/podcasts/${item.id}`} onClick={onClick} title={item.title}>
            <Cover src={item.cover} />
            <div className={styles['card-title']}>{item.title}</div>
            {item.author ? <div className={styles['card-author']}>{item.author}</div> : null}
        </a>
    );
});
Card.displayName = 'Card';

const Skeleton = ({ rows }) => (
    <React.Fragment>
        {
            Array.from({ length: rows }, (_, index) => (
                <div key={index} className={styles['row']}>
                    <div className={classnames(styles['row-title'], styles['skeleton-title'])} />
                    <div className={styles['row-items']}>
                        {Array.from({ length: 6 }, (__, i) => <div key={i} className={styles['skeleton-card']} />)}
                    </div>
                </div>
            ))
        }
    </React.Fragment>
);

const SkeletonGrid = () => (
    <div className={styles['grid']}>
        {Array.from({ length: 9 }, (_, i) => <div key={i} className={styles['skeleton-card']} />)}
    </div>
);

const Message = ({ text, onRetry, retryLabel }) => (
    <div className={styles['message']}>
        {text}
        {
            onRetry ?
                <button type={'button'} className={styles['retry']} onClick={onRetry}>{retryLabel}</button>
                :
                null
        }
    </div>
);

const Home = ({ text }) => {
    const [query, setQuery] = React.useState(readStoredQuery);
    const trimmed = query.trim();
    const debounced = useDebounced(trimmed, SEARCH_DELAY);
    const searching = trimmed.length >= SEARCH_MIN;
    React.useEffect(() => storeQuery(query), [query]);
    const [home, retryHome] = useJson(`${API}/home`);
    const [found, retrySearch] = useJson(searching && debounced.length >= SEARCH_MIN ? `${API}/search?q=${encodeURIComponent(debounced)}` : null);
    const rows = React.useMemo(() => toRows(home.data), [home.data]);
    const results = React.useMemo(() => toItems(found.data && found.data.items), [found.data]);
    const onChange = React.useCallback((event) => setQuery(event.target.value), []);
    const onClear = React.useCallback(() => setQuery(''), []);
    return (
        <React.Fragment>
            <div className={styles['header']}>
                <h1 className={styles['title']}>{text.title}</h1>
                <div className={styles['search']}>
                    <Icon className={styles['search-icon']} name={'search'} />
                    <input
                        className={styles['search-input']}
                        type={'search'}
                        value={query}
                        placeholder={text.search}
                        autoComplete={'off'}
                        autoCorrect={'off'}
                        spellCheck={false}
                        enterKeyHint={'search'}
                        onChange={onChange}
                    />
                    {
                        query.length > 0 ?
                            <button type={'button'} className={styles['search-clear']} title={text.clear} onClick={onClear}>
                                <Icon className={styles['search-clear-icon']} name={'close'} />
                            </button>
                            :
                            null
                    }
                </div>
            </div>
            {
                searching ?
                    debounced !== trimmed || (found.data === null && !found.error) ?
                        <SkeletonGrid />
                        :
                        found.error ?
                            <Message text={text.error} onRetry={retrySearch} retryLabel={text.retry} />
                            :
                            results.length === 0 ?
                                <Message text={text.noResults} />
                                :
                                <div className={classnames(styles['grid'], 'animation-fade-in')}>
                                    {results.map((item) => <Card key={item.id} item={item} />)}
                                </div>
                    :
                    home.error ?
                        <Message text={text.error} onRetry={retryHome} retryLabel={text.retry} />
                        :
                        home.data === null ?
                            <Skeleton rows={3} />
                            :
                            rows.length === 0 ?
                                <Message text={text.noResults} />
                                :
                                rows.map((row, index) => (
                                    <div key={index} className={classnames(styles['row'], 'animation-fade-in')}>
                                        <div className={styles['row-title']}>{row.title}</div>
                                        <div className={styles['row-items']}>
                                            {row.items.map((item) => <Card key={item.id} item={item} />)}
                                        </div>
                                    </div>
                                ))
            }
        </React.Fragment>
    );
};

const Detail = ({ id, text }) => {
    const [state, retry] = useJson(`${API}/show/${id}`);
    const podcast = React.useMemo(() => toPodcast(state.data), [state.data]);
    const [playing, setPlaying] = React.useState(null);
    const [expanded, setExpanded] = React.useState(false);
    const [shown, setShown] = React.useState(EPISODES_PAGE);
    const onBack = React.useCallback((event) => {
        if (openedFromList) {
            openedFromList = false;
            event.preventDefault();
            window.history.back();
        }
    }, []);
    const playingEpisode = podcast && playing ? podcast.episodes.find((episode) => episode.id === playing) : null;
    const longDescription = !!podcast && podcast.description.length > DESCRIPTION_LIMIT;
    return (
        <React.Fragment>
            {
                playingEpisode ?
                    <div className={styles['player']}>
                        <div className={styles['player-frame']}>
                            <iframe
                                key={playingEpisode.id}
                                className={styles['player-iframe']}
                                src={`https://www.youtube-nocookie.com/embed/${playingEpisode.id}?autoplay=1&playsinline=1&rel=0`}
                                title={playingEpisode.title}
                                allow={'autoplay; encrypted-media; picture-in-picture; fullscreen'}
                                allowFullScreen={true}
                            />
                        </div>
                        <div className={styles['player-bar']}>
                            <div className={styles['player-title']}>{playingEpisode.title}</div>
                            <button type={'button'} className={styles['player-close']} title={text.close} onClick={() => setPlaying(null)}>
                                <Icon className={styles['player-close-icon']} name={'close'} />
                            </button>
                        </div>
                    </div>
                    :
                    null
            }
            <div className={styles['detail-top']}>
                <a className={styles['back']} href={'#/podcasts'} onClick={onBack}>
                    <Icon className={styles['back-icon']} name={'chevron-back'} />
                    {text.back}
                </a>
            </div>
            {
                state.error ?
                    <Message text={text.error} onRetry={retry} retryLabel={text.retry} />
                    :
                    state.data === null ?
                        <div className={styles['detail-skeleton']}>
                            <div className={styles['skeleton-card']} />
                            <div className={styles['skeleton-lines']} />
                        </div>
                        :
                        podcast === null ?
                            <Message text={text.notFound} />
                            :
                            <React.Fragment>
                                <div className={classnames(styles['detail-header'], 'animation-fade-in')}>
                                    <Cover src={podcast.cover} className={styles['detail-cover']} />
                                    <div className={styles['detail-info']}>
                                        <h1 className={styles['detail-title']}>{podcast.title}</h1>
                                        {podcast.author ? <div className={styles['detail-author']}>{podcast.author}</div> : null}
                                    </div>
                                </div>
                                {
                                    podcast.description.length > 0 ?
                                        <div className={styles['description-wrap']}>
                                            <p className={classnames(styles['description'], { [styles['clamped']]: longDescription && !expanded })}>{podcast.description}</p>
                                            {
                                                longDescription ?
                                                    <button type={'button'} className={styles['more']} onClick={() => setExpanded((value) => !value)}>
                                                        {expanded ? text.less : text.more}
                                                    </button>
                                                    :
                                                    null
                                            }
                                        </div>
                                        :
                                        null
                                }
                                <h2 className={styles['section-title']}>{text.episodes}</h2>
                                {
                                    podcast.episodes.length === 0 ?
                                        <Message text={text.noEpisodes} />
                                        :
                                        <div className={styles['episodes']}>
                                            {
                                                podcast.episodes.slice(0, shown).map((episode) => (
                                                    <button
                                                        key={episode.id}
                                                        type={'button'}
                                                        className={classnames(styles['episode'], { [styles['playing']]: episode.id === playing })}
                                                        onClick={() => setPlaying(episode.id)}
                                                    >
                                                        <Icon className={styles['episode-icon']} name={'play'} />
                                                        <span className={styles['episode-info']}>
                                                            <span className={styles['episode-title']}>{episode.title}</span>
                                                            <span className={styles['episode-meta']}>{[episode.date, episode.duration].filter((part) => part.length > 0).join(' · ')}</span>
                                                        </span>
                                                    </button>
                                                ))
                                            }
                                            {
                                                podcast.episodes.length > shown ?
                                                    <button type={'button'} className={styles['more-episodes']} onClick={() => setShown((value) => value + EPISODES_PAGE)}>
                                                        {text.moreEpisodes}
                                                    </button>
                                                    :
                                                    null
                                            }
                                        </div>
                                }
                            </React.Fragment>
            }
        </React.Fragment>
    );
};

const Podcasts = ({ urlParams }) => {
    const { i18n } = useTranslation();
    const text = T[String(i18n.language || 'es').split('-')[0].toLowerCase()] || T.en;
    const rawId = urlParams && typeof urlParams.id === 'string' ? urlParams.id : null;
    const id = React.useMemo(() => {
        if (rawId === null) {
            return null;
        }
        try {
            return decodeURIComponent(rawId);
        } catch (_) {
            return '';
        }
    }, [rawId]);
    const scrollContainerRef = React.useRef(null);
    React.useEffect(() => {
        if (scrollContainerRef.current) {
            scrollContainerRef.current.scrollTop = 0;
        }
    }, [id]);
    return (
        <MainNavBars className={styles['podcasts-container']} route={'podcasts'}>
            <div ref={scrollContainerRef} className={styles['podcasts-content']}>
                {
                    id === null ?
                        <Home text={text} />
                        :
                        PODCAST_ID.test(id) ?
                            <Detail key={id} id={id} text={text} />
                            :
                            <React.Fragment>
                                <div className={styles['detail-top']}>
                                    <a className={styles['back']} href={'#/podcasts'}>
                                        <Icon className={styles['back-icon']} name={'chevron-back'} />
                                        {text.back}
                                    </a>
                                </div>
                                <Message text={text.notFound} />
                            </React.Fragment>
                }
            </div>
        </MainNavBars>
    );
};

module.exports = Podcasts;
