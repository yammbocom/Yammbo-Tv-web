// Yammbo Tv: portada de Podcasts: destacados, categorías, seguir escuchando, episodios
// recientes, filas por categoría y búsqueda.

const React = require('react');
const classnames = require('classnames');
const { default: Icon } = require('@stremio/stremio-icons/react');
const { API, useJson, toItems, toHome } = require('./podcastsApi');
const history = require('./podcastsHistory');
const { openFromList, podcastHref, Cover, Card, EpisodeCard, Scroller, Row, Message } = require('./parts');
const styles = require('./styles');

const SEARCH_MIN = 2;
const SEARCH_DELAY = 400;
const FEATURED_DELAY = 9000;

// Lo que se recuerda al abrir una ficha y volver.
const remembered = { query: '', category: null };

const useDebounced = (value, delay) => {
    const [debounced, setDebounced] = React.useState(value);
    React.useEffect(() => {
        const timeout = setTimeout(() => setDebounced(value), delay);
        return () => clearTimeout(timeout);
    }, [value, delay]);
    return debounced;
};

const Featured = ({ items, text }) => {
    const [index, setIndex] = React.useState(0);
    const [paused, setPaused] = React.useState(false);
    const item = items[index] || items[0];
    React.useEffect(() => {
        const still = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (paused || still || items.length < 2) {
            return;
        }
        const timeout = setTimeout(() => setIndex((index + 1) % items.length), FEATURED_DELAY);
        return () => clearTimeout(timeout);
    }, [index, paused, items]);
    const pause = React.useCallback(() => setPaused(true), []);
    const resume = React.useCallback(() => setPaused(false), []);
    return (
        <section className={styles['featured']} onMouseEnter={pause} onMouseLeave={resume} onFocus={pause} onBlur={resume}>
            <div key={item.id} className={classnames(styles['featured-slide'], 'animation-fade-in')}>
                {item.cover ? <img className={styles['backdrop']} src={item.cover} alt={' '} draggable={false} /> : null}
                <a className={styles['featured-cover-link']} href={podcastHref(item.id)} tabIndex={-1} aria-hidden={true} onClick={() => openFromList(item.id)}>
                    <Cover src={item.cover} title={item.title} />
                </a>
                <div className={styles['featured-info']}>
                    <div className={styles['featured-kicker']}>{text.featured}</div>
                    <h2 className={styles['featured-title']}>{item.title}</h2>
                    <div className={styles['featured-meta']}>
                        {[item.author, item.count ? text.count(item.count) : '', item.latest ? text.date(item.latest) : ''].filter(Boolean).join(' · ')}
                    </div>
                    <p className={styles['featured-description']}>{item.description}</p>
                    <div className={styles['actions']}>
                        {
                            item.latest ?
                                <a className={styles['button']} href={podcastHref(item.id)} onClick={() => openFromList(item.id, item.latest.id)}>
                                    <Icon className={styles['button-icon']} name={'play'} />
                                    {text.playLatest}
                                </a>
                                :
                                null
                        }
                        <a className={classnames(styles['button'], styles['secondary'])} href={podcastHref(item.id)} onClick={() => openFromList(item.id)}>{text.details}</a>
                    </div>
                </div>
            </div>
            {
                items.length > 1 ?
                    <div className={styles['dots']}>
                        {
                            items.map((other, i) => (
                                <button key={other.id} type={'button'} className={classnames(styles['dot'], { [styles['active']]: other === item })} title={other.title} aria-label={other.title} onClick={() => setIndex(i)} />
                            ))
                        }
                    </div>
                    :
                    null
            }
        </section>
    );
};

const HomeSkeleton = () => (
    <React.Fragment>
        <div className={classnames(styles['featured'], styles['skeleton'])} />
        {
            Array.from({ length: 2 }, (_, index) => (
                <div key={index} className={styles['row']}>
                    <div className={styles['skeleton-title']} />
                    <Scroller>
                        {Array.from({ length: 10 }, (__, i) => <div key={i} className={classnames(styles['card'], styles['skeleton-card'])} />)}
                    </Scroller>
                </div>
            ))
        }
    </React.Fragment>
);

const Home = ({ text, uid, onReady }) => {
    const [query, setQuery] = React.useState(remembered.query);
    const [category, setCategory] = React.useState(remembered.category);
    const [listening, setListening] = React.useState(() => history.pending(uid));
    const trimmed = query.trim();
    const debounced = useDebounced(trimmed, SEARCH_DELAY);
    const searching = trimmed.length >= SEARCH_MIN;
    React.useEffect(() => {
        remembered.query = query;
        remembered.category = category;
    }, [query, category]);
    const [state, retryHome] = useJson(`${API}/home`);
    const [found, retrySearch] = useJson(searching && debounced.length >= SEARCH_MIN ? `${API}/search?q=${encodeURIComponent(debounced)}` : null);
    const home = React.useMemo(() => toHome(state.data), [state.data]);
    const results = React.useMemo(() => toItems(found.data && found.data.items), [found.data]);
    const ready = home.rows.length > 0;
    React.useLayoutEffect(() => {
        if (ready) {
            onReady();
        }
    }, [ready]);
    const onChange = React.useCallback((event) => setQuery(event.target.value), []);
    const onClear = React.useCallback(() => setQuery(''), []);
    const onRemove = React.useCallback((id) => {
        history.remove(uid, id);
        setListening(history.pending(uid));
    }, [uid]);
    const selected = home.rows.find((row) => row.key === category && row.key !== '') || null;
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
                        aria-label={text.search}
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
                        <div className={styles['grid']}>
                            {Array.from({ length: 12 }, (_, i) => <div key={i} className={styles['skeleton-card']} />)}
                        </div>
                        :
                        found.error ?
                            <Message text={text.error} onRetry={retrySearch} retryLabel={text.retry} />
                            :
                            results.length === 0 ?
                                <Message text={text.noResults} />
                                :
                                <div className={classnames(styles['grid'], 'animation-fade-in')}>
                                    {results.map((item) => <Card key={item.id} item={item} text={text} />)}
                                </div>
                    :
                    state.error ?
                        <Message text={text.error} onRetry={retryHome} retryLabel={text.retry} />
                        :
                        state.data === null ?
                            <HomeSkeleton />
                            :
                            !ready ?
                                <Message text={text.noResults} />
                                :
                                <React.Fragment>
                                    <Scroller className={styles['chips']}>
                                        {
                                            [{ key: null }, ...home.rows.filter((row) => row.key !== '')].map((row) => (
                                                <button
                                                    key={row.key || 'all'}
                                                    type={'button'}
                                                    data-item={true}
                                                    aria-pressed={selected === null ? row.key === null : selected === row}
                                                    className={classnames(styles['chip'], { [styles['active']]: selected === null ? row.key === null : selected === row })}
                                                    onClick={() => setCategory(row.key)}
                                                >
                                                    {row.key === null ? text.all : text.row(row)}
                                                </button>
                                            ))
                                        }
                                    </Scroller>
                                    {
                                        selected !== null ?
                                            <div key={selected.key} className={classnames(styles['grid'], 'animation-fade-in')}>
                                                {selected.items.map((item) => <Card key={item.id} item={item} text={text} />)}
                                            </div>
                                            :
                                            <React.Fragment>
                                                {home.featured.length > 0 ? <Featured items={home.featured} text={text} /> : null}
                                                {
                                                    listening.length > 0 ?
                                                        <Row title={text.continueListening} className={styles['wide']}>
                                                            {
                                                                listening.map((entry) => (
                                                                    <EpisodeCard key={entry.id} show={entry} episode={entry.episode} progress={history.progress(entry, entry.episode.id)} onRemove={onRemove} removeLabel={text.remove} />
                                                                ))
                                                            }
                                                        </Row>
                                                        :
                                                        null
                                                }
                                                {
                                                    home.rows.map((row, index) => (
                                                        <React.Fragment key={row.key || index}>
                                                            <Row title={text.row(row)} action={text.seeAll} onAction={row.key ? () => { setCategory(row.key); onReady(0); } : null}>
                                                                {row.items.map((item) => <Card key={item.id} item={item} text={text} />)}
                                                            </Row>
                                                            {
                                                                index === 0 && home.episodes.length > 0 ?
                                                                    <Row title={text.newEpisodes} className={styles['wide']}>
                                                                        {home.episodes.map((episode) => <EpisodeCard key={episode.id} show={episode.show} episode={episode} meta={text.date(episode)} />)}
                                                                    </Row>
                                                                    :
                                                                    null
                                                            }
                                                        </React.Fragment>
                                                    ))
                                                }
                                            </React.Fragment>
                                    }
                                </React.Fragment>
            }
        </React.Fragment>
    );
};

module.exports = Home;
