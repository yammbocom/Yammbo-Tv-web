// Yammbo TV: carrusel de la portada. Se desliza con el dedo (scroll nativo) y pasa
// solo; se para con el ratón o el foco encima, al tocarlo y con «reducir movimiento».

const React = require('react');
const PropTypes = require('prop-types');
const classnames = require('classnames');
const { default: Icon } = require('@stremio/stremio-icons/react');
const { useRouteFocused } = require('stremio-router');
const yamboWatching = require('stremio/common/yamboWatching');
const { openTitle } = require('stremio/common/yamboOpenChannel');
const { openFromList, podcastHref } = require('stremio/routes/Podcasts/parts');
const { detailHref } = require('./homeApi');
const styles = require('./home-styles');

const SLIDE_DELAY = 8000;
const LONG_TITLE = 32;

const prefersStill = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const selectItems = (state) => state.items;

const Slide = ({ slide, text, active, near, first, position }) => {
    const podcast = slide.kind === 'podcast';
    const started = yamboWatching.useYamboWatching(selectItems).find((item) => item.meta_id === slide.id && item.meta_type === slide.type) || null;
    const href = podcast ? podcastHref(slide.id) : detailHref(slide);
    const onPlay = React.useCallback((event) => {
        if (podcast) {
            openFromList(slide.id, slide.latest);
            return;
        }
        event.preventDefault();
        openTitle({ type: slide.type, id: slide.id, videoId: started && started.video_id || slide.play, fallback: href });
    }, [slide, started, href]);
    const onDetails = React.useCallback(() => podcast && openFromList(slide.id), [slide]);
    const tabIndex = active ? 0 : -1;
    const meta = [
        slide.releaseInfo,
        slide.author,
        Array.isArray(slide.genres) ? slide.genres.slice(0, 2).join(', ') : null,
        slide.runtime,
        slide.episodes > 1 ? `${slide.episodes} ${podcast ? text.podcastEpisodes : text.episodes}` : null,
    ].filter(Boolean).join(' · ');
    return (
        <div className={classnames(styles['slide'], { [styles['podcast']]: podcast })} role={'group'} aria-roledescription={'slide'} aria-label={`${position}: ${slide.name}`} aria-hidden={!active}>
            {
                near ?
                    <React.Fragment>
                        <img
                            className={styles['slide-image']}
                            src={slide.image}
                            srcSet={slide.imageSmall ? `${slide.imageSmall} 960w, ${slide.image} 1920w` : undefined}
                            sizes={slide.imageSmall ? '100vw' : undefined}
                            style={slide.focus ? { objectPosition: slide.focus } : undefined}
                            fetchPriority={first ? 'high' : undefined}
                            decoding={'async'}
                            draggable={false}
                            alt={''}
                        />
                        {podcast ? <img className={styles['slide-cover']} src={slide.image} decoding={'async'} draggable={false} alt={''} /> : null}
                    </React.Fragment>
                    :
                    null
            }
            <div className={styles['slide-shade']} />
            <div className={styles['slide-info']}>
                <div className={styles['slide-kind']}>{text.kinds[slide.kind]}</div>
                <h2 className={classnames(styles['slide-title'], { [styles['long']]: slide.name.length > LONG_TITLE })}>{slide.name}</h2>
                {meta.length > 0 ? <div className={styles['slide-meta']}>{meta}</div> : null}
                <p className={styles['slide-description']}>{slide.description}</p>
                <div className={styles['slide-actions']}>
                    <a className={styles['slide-button']} href={href} tabIndex={tabIndex} onClick={onPlay}>
                        <Icon className={styles['slide-button-icon']} name={'play'} />
                        {podcast ? text.listen : started ? text.resume : text.watch}
                    </a>
                    <a className={classnames(styles['slide-button'], styles['secondary'])} href={href} tabIndex={tabIndex} onClick={onDetails}>{text.more}</a>
                </div>
            </div>
        </div>
    );
};

Slide.propTypes = {
    slide: PropTypes.object,
    text: PropTypes.object,
    active: PropTypes.bool,
    near: PropTypes.bool,
    first: PropTypes.bool,
    position: PropTypes.string,
};

const HomeHero = ({ slides, text }) => {
    const trackRef = React.useRef(null);
    const [index, setIndex] = React.useState(0);
    const [seen, setSeen] = React.useState(1);
    const [held, setHeld] = React.useState(false);
    const [stopped, setStopped] = React.useState(prefersStill);
    const [picks, setPicks] = React.useState(0);
    const routeFocused = useRouteFocused();
    const count = slides.length;
    const current = Math.min(index, count - 1);
    const goTo = React.useCallback((next) => {
        const track = trackRef.current;
        if (track !== null) {
            // De la última a la primera se salta: rebobinar por todas marea.
            const smooth = !prefersStill() && Math.abs(next - current) === 1;
            track.scrollTo({ left: next * track.clientWidth, behavior: smooth ? 'smooth' : 'instant' });
        }
    }, [current]);
    // Elegir una diapositiva a mano vuelve a contar el tiempo desde cero.
    const pick = React.useCallback((next) => {
        setPicks((value) => value + 1);
        goTo((next + count) % count);
    }, [goTo, count]);
    // Con flechas (teclado o mando) el foco va con la diapositiva: si no, Intro abriría
    // la anterior, ya fuera de la vista. En los extremos sigue la navegación normal.
    const onKeyDown = React.useCallback((event) => {
        const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        const links = Array.from(trackRef.current.children, (slide) => Array.from(slide.querySelectorAll('a')));
        const at = links.findIndex((group) => group.includes(event.target));
        if (!direction || at === -1) {
            return;
        }
        const sibling = links[at][links[at].indexOf(event.target) + direction];
        const next = links[at + direction];
        if (sibling || next) {
            event.preventDefault();
            (sibling || next[0]).focus({ preventScroll: true });
            if (!sibling) {
                pick(at + direction);
            }
        }
    }, [pick]);
    const step = React.useCallback(() => goTo((current + 1) % count), [goTo, current, count]);
    const onScroll = React.useCallback(() => {
        const track = trackRef.current;
        if (track.clientWidth > 0) {
            setIndex(Math.round(track.scrollLeft / track.clientWidth));
        }
    }, []);
    // Las imágenes se piden una por delante, y las vistas se quedan.
    React.useEffect(() => setSeen((value) => Math.max(value, current + 1)), [current]);
    React.useEffect(() => {
        if (stopped || held || !routeFocused || count < 2) {
            return;
        }
        const interval = setInterval(() => {
            const track = trackRef.current;
            // Con la portada ya fuera de la vista (o la pestaña oculta) no se mueve.
            if (!document.hidden && track !== null && track.getBoundingClientRect().bottom > 120) {
                step();
            }
        }, SLIDE_DELAY);
        return () => clearInterval(interval);
    }, [stopped, held, routeFocused, count, step, picks]);
    // Al girar el móvil o cambiar la ventana, la misma diapositiva sigue centrada.
    React.useEffect(() => {
        const onResize = () => {
            const track = trackRef.current;
            track.scrollTo({ left: current * track.clientWidth, behavior: 'instant' });
        };
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, [current]);
    const hold = React.useCallback(() => setHeld(true), []);
    const release = React.useCallback(() => setHeld(false), []);
    const onPointerEnter = React.useCallback((event) => event.pointerType === 'mouse' && setHeld(true), []);
    const onFocus = React.useCallback((event) => event.target.matches(':focus-visible') && setHeld(true), []);
    const toggle = React.useCallback(() => setStopped((value) => !value), []);
    return (
        <section className={styles['hero']} aria-roledescription={'carousel'} aria-label={text.featured}
            onPointerEnter={onPointerEnter} onPointerLeave={release} onTouchStart={hold} onTouchEnd={release} onTouchCancel={release}
            onFocus={onFocus} onBlur={release}>
            <div ref={trackRef} className={styles['track']} onScroll={onScroll} onKeyDown={onKeyDown}>
                {
                    slides.map((slide, i) => (
                        <Slide key={slide.id} slide={slide} text={text} active={i === current} near={i <= seen} first={i === 0} position={`${i + 1}/${count}`} />
                    ))
                }
            </div>
            {
                count > 1 ?
                    <React.Fragment>
                        <button type={'button'} className={classnames(styles['hero-arrow'], styles['back'])} tabIndex={-1} aria-hidden={true} onClick={() => pick(current - 1)}>
                            <Icon className={styles['hero-arrow-icon']} name={'chevron-back'} />
                        </button>
                        <button type={'button'} className={classnames(styles['hero-arrow'], styles['forward'])} tabIndex={-1} aria-hidden={true} onClick={() => pick(current + 1)}>
                            <Icon className={styles['hero-arrow-icon']} name={'chevron-forward'} />
                        </button>
                        <div className={styles['controls']}>
                            {
                                slides.map((slide, i) => (
                                    <button key={slide.id} type={'button'} className={classnames(styles['dot'], { [styles['active']]: i === current })} aria-label={slide.name} aria-current={i === current} onClick={() => pick(i)}>
                                        <span className={styles['dot-mark']} />
                                    </button>
                                ))
                            }
                            <button type={'button'} className={styles['toggle']} aria-label={stopped ? text.play : text.pause} title={stopped ? text.play : text.pause} onClick={toggle}>
                                <Icon className={styles['toggle-icon']} name={stopped ? 'play' : 'pause'} />
                            </button>
                        </div>
                    </React.Fragment>
                    :
                    null
            }
        </section>
    );
};

HomeHero.propTypes = {
    slides: PropTypes.arrayOf(PropTypes.object),
    text: PropTypes.object,
};

module.exports = HomeHero;
