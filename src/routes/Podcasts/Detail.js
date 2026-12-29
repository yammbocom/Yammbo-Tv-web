// Yammbo Tv: ficha de un podcast con sus episodios y el reproductor fijo arriba.

const React = require('react');
const classnames = require('classnames');
const { default: Icon } = require('@stremio/stremio-icons/react');
const { API, useJson, toPodcast } = require('./podcastsApi');
const history = require('./podcastsHistory');
const PodcastPlayer = require('./PodcastPlayer');
const { opened, Cover, Thumb, Message } = require('./parts');
const styles = require('./styles');

const EPISODES_PAGE = 30;
const DESCRIPTION_LIMIT = 220;
// Con pocos episodios, buscar u ordenar estorba más que ayuda.
const TOOLS_MIN = 8;
// Si fallan tantos seguidos, el problema no son los episodios: se para y se avisa.
const MAX_SKIPS = 3;

const plain = (value) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const ORDERS = {
    newest: (a, b) => b.published - a.published,
    oldest: (a, b) => a.published - b.published,
    popular: (a, b) => b.views - a.views
};

const EpisodeRow = React.memo(({ episode, playing, progress, text, onPlay }) => (
    <button type={'button'} className={classnames(styles['episode'], { [styles['playing']]: playing })} onClick={() => onPlay(episode.id)}>
        <Thumb episode={episode} progress={progress} />
        <span className={styles['episode-info']}>
            <span className={styles['episode-title']}>{episode.title}</span>
            <span className={styles['episode-meta']}>
                {playing ? <span className={styles['episode-now']}>{text.nowPlaying}</span> : null}
                {text.date(episode)}
            </span>
            {episode.description ? <span className={styles['episode-description']}>{episode.description}</span> : null}
        </span>
    </button>
));
EpisodeRow.displayName = 'EpisodeRow';

const Detail = ({ id, text, uid }) => {
    const [state, retry] = useJson(`${API}/show/${id}`);
    const podcast = React.useMemo(() => toPodcast(state.data), [state.data]);
    const [playing, setPlaying] = React.useState(() => {
        const wanted = opened.play !== null && opened.play.id === id ? opened.play.episodeId : null;
        opened.play = null;
        return wanted;
    });
    // Episodios que el reproductor ha rechazado en este dispositivo: desaparecen de la lista.
    const [blocked, setBlocked] = React.useState([]);
    const [entry, setEntry] = React.useState(() => history.get(uid, id));
    const [expanded, setExpanded] = React.useState(false);
    const [shown, setShown] = React.useState(EPISODES_PAGE);
    const [order, setOrder] = React.useState('newest');
    const [query, setQuery] = React.useState('');
    const skips = React.useRef(0);
    React.useEffect(() => {
        if (state.missing || state.data !== null) {
            history.seen(uid, id, !state.missing);
        }
    }, [state.missing, state.data]);
    const onBack = React.useCallback((event) => {
        if (opened.fromList) {
            opened.fromList = false;
            event.preventDefault();
            window.history.back();
        }
    }, []);

    const all = podcast !== null ? podcast.episodes : [];
    const dated = all.length > 0 && all.every((episode) => episode.published !== null);
    const sorted = React.useMemo(() => {
        const list = all.filter((episode) => !blocked.includes(episode.id) || episode.id === playing);
        return dated || order === 'popular' ? list.sort(ORDERS[order]) : list;
    }, [podcast, blocked, playing, order]);
    const visible = React.useMemo(() => {
        const words = plain(query.trim()).split(/\s+/).filter(Boolean);
        return words.length === 0 ? sorted : sorted.filter((episode) => {
            const name = plain(episode.title);
            return words.every((word) => name.includes(word));
        });
    }, [sorted, query]);
    const latest = React.useMemo(() => dated ? sorted.reduce((best, episode) => best === null || episode.published > best.published ? episode : best, null) : sorted[0] || null, [sorted]);
    // Un enlace a un episodio que ya no está abre el más reciente.
    const playingEpisode = playing !== null ? sorted.find((episode) => episode.id === playing) || latest : null;
    React.useEffect(() => {
        if (podcast !== null && playing !== null && (playingEpisode === null || playingEpisode.id !== playing)) {
            setPlaying(playingEpisode !== null ? playingEpisode.id : null);
        }
    }, [podcast, playing, playingEpisode]);
    const position = playingEpisode !== null ? sorted.indexOf(playingEpisode) : -1;
    const next = position >= 0 ? sorted[position + 1] || null : null;
    const resumable = entry !== null ? sorted.find((episode) => episode.id === entry.episode.id && history.resumeAt(entry, episode.id) > 0) || null : null;
    const main = resumable || latest;
    const longDescription = podcast !== null && podcast.description.length > DESCRIPTION_LIMIT;

    const play = React.useCallback((episodeId) => {
        skips.current = 0;
        setPlaying(episodeId);
    }, []);
    const onClose = React.useCallback(() => setPlaying(null), []);
    const onProgress = (time, duration) => {
        skips.current = 0;
        history.save(uid, podcast, playingEpisode, time, duration);
        setEntry(history.get(uid, id));
    };
    const onFailed = () => {
        skips.current++;
        setBlocked((list) => list.concat(playingEpisode.id));
    };
    const goNext = next !== null ? () => setPlaying(next.id) : null;

    if (state.error || state.data === null || podcast === null || all.length === 0) {
        return (
            <React.Fragment>
                <div className={styles['detail-top']}>
                    <a className={styles['back']} href={'#/podcasts'} onClick={onBack}>
                        <Icon className={styles['back-icon']} name={'chevron-back'} />
                        {text.back}
                    </a>
                </div>
                {
                    state.error && !state.missing ?
                        <Message text={text.error} onRetry={retry} retryLabel={text.retry} />
                        :
                        state.data === null && !state.error ?
                            <div className={styles['detail-skeleton']}>
                                <div className={styles['skeleton-card']} />
                                <div className={styles['skeleton-lines']} />
                            </div>
                            :
                            <Message text={text.notFound} />
                }
            </React.Fragment>
        );
    }
    return (
        <React.Fragment>
            {
                playingEpisode !== null ?
                    <PodcastPlayer
                        key={playingEpisode.id}
                        episode={playingEpisode}
                        start={history.resumeAt(entry, playingEpisode.id)}
                        text={text}
                        autoSkip={skips.current < MAX_SKIPS}
                        onProgress={onProgress}
                        onEnded={() => goNext !== null && goNext()}
                        onFailed={onFailed}
                        onClose={onClose}
                        onNext={goNext}
                    />
                    :
                    null
            }
            <div className={classnames(styles['detail-hero'], 'animation-fade-in')}>
                {podcast.cover ? <img className={styles['backdrop']} src={podcast.cover} alt={' '} draggable={false} /> : null}
                <div className={styles['detail-top']}>
                    <a className={styles['back']} href={'#/podcasts'} onClick={onBack}>
                        <Icon className={styles['back-icon']} name={'chevron-back'} />
                        {text.back}
                    </a>
                </div>
                <div className={styles['detail-header']}>
                    <Cover src={podcast.cover} title={podcast.title} className={styles['detail-cover']} />
                    <div className={styles['detail-info']}>
                        <h1 className={styles['detail-title']}>{podcast.title}</h1>
                        <div className={styles['detail-meta']}>
                            {[podcast.author, text.count(sorted.length), latest !== null ? text.date(latest) : ''].filter(Boolean).join(' · ')}
                        </div>
                        {
                            main !== null ?
                                <div className={styles['actions']}>
                                    <button type={'button'} className={styles['button']} title={main.title} onClick={() => play(main.id)}>
                                        <Icon className={styles['button-icon']} name={'play'} />
                                        {resumable !== null ? text.resume : text.playLatest}
                                    </button>
                                </div>
                                :
                                null
                        }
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
            </div>
            <div className={styles['episodes-header']}>
                <h2 className={styles['section-title']}>{text.episodes}</h2>
                {
                    all.length >= TOOLS_MIN ?
                        <div className={styles['tools']}>
                            <div className={styles['orders']} role={'group'} aria-label={text.order}>
                                {
                                    Object.keys(ORDERS).filter((key) => dated || key !== 'oldest').map((key) => (
                                        <button key={key} type={'button'} aria-pressed={order === key} className={classnames(styles['order'], { [styles['active']]: order === key })} onClick={() => setOrder(key)}>{text[key]}</button>
                                    ))
                                }
                            </div>
                            <div className={classnames(styles['search'], styles['small'])}>
                                <Icon className={styles['search-icon']} name={'search'} />
                                <input className={styles['search-input']} type={'search'} value={query} placeholder={text.searchEpisodes} aria-label={text.searchEpisodes} autoComplete={'off'} spellCheck={false} onChange={(event) => setQuery(event.target.value)} />
                            </div>
                        </div>
                        :
                        null
                }
            </div>
            {
                visible.length === 0 ?
                    <Message text={text.noResults} />
                    :
                    <div className={styles['episodes']}>
                        {
                            visible.slice(0, shown).map((episode) => (
                                <EpisodeRow key={episode.id} episode={episode} playing={episode === playingEpisode} progress={history.progress(entry, episode.id)} text={text} onPlay={play} />
                            ))
                        }
                        {
                            visible.length > shown ?
                                <button type={'button'} className={styles['more-episodes']} onClick={() => setShown((value) => value + EPISODES_PAGE)}>
                                    {text.moreEpisodes}
                                </button>
                                :
                                null
                        }
                    </div>
            }
        </React.Fragment>
    );
};

module.exports = Detail;
