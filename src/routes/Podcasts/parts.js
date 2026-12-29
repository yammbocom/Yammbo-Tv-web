// Yammbo Tv: piezas de la sección Podcasts (portadas, tarjetas y filas deslizables).

const React = require('react');
const classnames = require('classnames');
const { default: Icon } = require('@stremio/stremio-icons/react');
const styles = require('./styles');

// Si la ficha se abrió desde la lista, "Volver" retrocede en el historial (no
// apila otra entrada de la lista); si se abrió por enlace directo, va a la lista.
// `play` es el episodio que debe sonar al abrirla.
const opened = { fromList: false, play: null };
const openFromList = (id, episodeId) => {
    opened.fromList = true;
    opened.play = episodeId ? { id, episodeId } : null;
};
const podcastHref = (id) => `#/podcasts/${id}`;

// Una portada que no carga deja su sitio al nombre del programa, nunca a un hueco gris.
const Cover = ({ src, title, className }) => {
    const [failed, setFailed] = React.useState(false);
    React.useEffect(() => setFailed(false), [src]);
    // Los fotogramas hqdefault son 4:3 con bandas negras arriba y abajo: se amplían para recortarlas.
    const letterboxed = typeof src === 'string' && src.includes('/hqdefault');
    return (
        <div className={classnames(styles['cover'], className)}>
            {
                src && !failed ?
                    <img className={classnames(styles['cover-image'], { [styles['letterboxed']]: letterboxed })} src={src} alt={' '} loading={'lazy'} decoding={'async'} draggable={false} onError={() => setFailed(true)} />
                    :
                    <div className={styles['cover-name']}>{title}</div>
            }
        </div>
    );
};

const Thumb = ({ episode, progress, children }) => {
    const [failed, setFailed] = React.useState(false);
    return (
        <span className={styles['thumb']}>
            {
                episode.thumb && !failed ?
                    <img className={styles['thumb-image']} src={episode.thumb.replace('/hqdefault', '/mqdefault')} alt={' '} loading={'lazy'} decoding={'async'} draggable={false} onError={() => setFailed(true)} />
                    :
                    null
            }
            {episode.duration ? <span className={styles['thumb-duration']}>{episode.duration}</span> : null}
            <span className={styles['thumb-play']}><Icon className={styles['thumb-play-icon']} name={'play'} /></span>
            {children}
            {progress > 0 ? <span className={styles['progress']}><span className={styles['progress-bar']} style={{ width: `${progress * 100}%` }} /></span> : null}
        </span>
    );
};

const Card = React.memo(({ item, text }) => {
    const onClick = React.useCallback(() => openFromList(item.id), [item.id]);
    return (
        <a className={styles['card']} href={podcastHref(item.id)} onClick={onClick} title={item.title}>
            <Cover src={item.cover} title={item.title} />
            <div className={styles['card-title']}>{item.title}</div>
            <div className={styles['card-meta']}>{item.author || (item.count ? text.count(item.count) : '')}</div>
        </a>
    );
});
Card.displayName = 'Card';

const EpisodeCard = React.memo(({ show, episode, meta, progress, onRemove, removeLabel }) => {
    const onClick = React.useCallback(() => openFromList(show.id, episode.id), [show.id, episode.id]);
    return (
        <div className={styles['episode-card']}>
            <a className={styles['episode-card-link']} href={podcastHref(show.id)} onClick={onClick} title={episode.title}>
                <Thumb episode={episode} progress={progress} />
                <span className={styles['episode-card-info']}>
                    <Cover src={show.cover} title={''} className={styles['episode-card-cover']} />
                    <span className={styles['episode-card-text']}>
                        <span className={styles['episode-card-title']}>{episode.title}</span>
                        <span className={styles['card-meta']}>{[show.title, meta].filter(Boolean).join(' · ')}</span>
                    </span>
                </span>
            </a>
            {
                onRemove ?
                    <button type={'button'} className={styles['episode-card-remove']} title={removeLabel} aria-label={removeLabel} onClick={() => onRemove(show.id)}>
                        <Icon className={styles['episode-card-remove-icon']} name={'close'} />
                    </button>
                    :
                    null
            }
        </div>
    );
});
EpisodeCard.displayName = 'EpisodeCard';

// Fila que se desliza: con el dedo o el trackpad se arrastra; con ratón hay flechas y con
// teclado o mando el foco pasa a la tarjeta de al lado (mismo comportamiento que MetaRowScroller).
const Scroller = ({ className, children }) => {
    const ref = React.useRef(null);
    const [can, setCan] = React.useState({ back: false, forward: false });
    const update = React.useCallback(() => {
        const node = ref.current;
        if (node === null) {
            return;
        }
        const back = node.scrollLeft > 4;
        const forward = node.scrollLeft < node.scrollWidth - node.clientWidth - 4;
        setCan((current) => current.back === back && current.forward === forward ? current : { back, forward });
    }, []);
    const scroll = (direction) => ref.current.scrollBy({ left: direction * ref.current.clientWidth * 0.8, behavior: 'smooth' });
    const onKeyDown = React.useCallback((event) => {
        const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
        if (direction === 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
            return;
        }
        const items = Array.from(ref.current.querySelectorAll('a, button[data-item]'));
        const next = items[items.indexOf(event.target) + direction];
        if (items.includes(event.target) && next) {
            event.preventDefault();
            next.focus({ preventScroll: true });
            next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
    }, []);
    React.useLayoutEffect(update, [children]);
    React.useEffect(() => {
        window.addEventListener('resize', update);
        return () => window.removeEventListener('resize', update);
    }, []);
    return (
        <div className={classnames(styles['scroller'], className)}>
            <div ref={ref} className={styles['scroller-items']} onScroll={update} onKeyDown={onKeyDown}>{children}</div>
            {
                [['back', -1], ['forward', 1]].map(([side, direction]) => can[side] ?
                    <button key={side} type={'button'} className={classnames(styles['arrow'], styles[side])} tabIndex={-1} aria-hidden={true} onClick={() => scroll(direction)}>
                        <Icon className={styles['arrow-icon']} name={`chevron-${side}`} />
                    </button>
                    :
                    null
                )
            }
        </div>
    );
};

const Row = ({ title, action, onAction, children, className }) => (
    <section className={classnames(styles['row'], 'animation-fade-in')}>
        <div className={styles['row-header']}>
            <h2 className={styles['row-title']}>{title}</h2>
            {onAction ? <button type={'button'} className={styles['row-action']} onClick={onAction}>{action}</button> : null}
        </div>
        <Scroller className={className}>{children}</Scroller>
    </section>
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

module.exports = { opened, openFromList, podcastHref, Cover, Thumb, Card, EpisodeCard, Scroller, Row, Message };
