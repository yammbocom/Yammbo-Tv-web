// Yammbo Tv: reproductor de un episodio: iframe de YouTube (nocookie) con el que se habla por
// postMessage. Avisa del avance (para seguir escuchando), del final y de los episodios que no
// admiten reproducirse, que se saltan solos.
//
// 🚨 El iframe nunca va con display:none (YouTube lo silencia): cuando no suena
// nada se quita del DOM.
// El padre lo monta con key = id del episodio, así el estado empieza limpio en cada episodio.

const React = require('react');
const classnames = require('classnames');
const { default: Icon } = require('@stremio/stremio-icons/react');
const styles = require('./styles');

const YOUTUBE_ORIGIN = 'https://www.youtube-nocookie.com';
// Códigos de error del reproductor embebido: 100 no existe/privado; 101/150/153 el dueño no permite incrustarlo.
const EMBED_ERRORS = [100, 101, 150, 153];
const ENDED = 0;
const SAVE_EVERY = 5;
const SKIP_DELAY = 2500;

const PodcastPlayer = ({ episode, start, text, autoSkip, onProgress, onEnded, onFailed, onClose, onNext }) => {
    const iframeRef = React.useRef(null);
    const [failed, setFailed] = React.useState(false);
    const handlers = React.useRef(null);
    handlers.current = { onProgress, onEnded, onFailed, onNext };
    React.useEffect(() => {
        const position = { time: 0, duration: 0, saved: 0, ended: false };
        const save = () => {
            if (position.time !== position.saved && position.duration > 0) {
                position.saved = position.time;
                handlers.current.onProgress(position.time, position.duration);
            }
        };
        const onMessage = (event) => {
            const frame = iframeRef.current;
            if (!frame || event.source !== frame.contentWindow || event.origin !== YOUTUBE_ORIGIN) {
                return;
            }
            let data = event.data;
            if (typeof data === 'string') {
                try {
                    data = JSON.parse(data);
                } catch (_) {
                    return;
                }
            }
            if (!data || typeof data !== 'object') {
                return;
            }
            if (data.event === 'onError' && EMBED_ERRORS.includes(Number(data.info))) {
                setFailed(true);
                handlers.current.onFailed();
                return;
            }
            const info = data.info && typeof data.info === 'object' ? data.info : null;
            if (data.event !== 'infoDelivery' || info === null) {
                return;
            }
            if (typeof info.duration === 'number') {
                position.duration = info.duration;
            }
            if (typeof info.currentTime === 'number') {
                position.time = info.currentTime;
                if (Math.abs(position.time - position.saved) >= SAVE_EVERY) {
                    save();
                }
            }
            if (info.playerState === ENDED && !position.ended && position.duration > 0) {
                position.ended = true;
                position.time = position.duration;
                save();
                handlers.current.onEnded();
            }
        };
        window.addEventListener('message', onMessage);
        window.addEventListener('pagehide', save);
        return () => {
            window.removeEventListener('message', onMessage);
            window.removeEventListener('pagehide', save);
            save();
        };
    }, []);
    const skipping = failed && autoSkip && onNext !== null;
    React.useEffect(() => {
        if (!skipping) {
            return;
        }
        const timeout = setTimeout(() => handlers.current.onNext && handlers.current.onNext(), SKIP_DELAY);
        return () => clearTimeout(timeout);
    }, [skipping]);
    const onLoad = React.useCallback(() => {
        // Sin este "listening" el reproductor no avisa de sus eventos.
        const frame = iframeRef.current;
        if (frame && frame.contentWindow) {
            frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: episode.id, channel: 'widget' }), YOUTUBE_ORIGIN);
        }
    }, [episode.id]);
    // El origen de la dirección se fija al montar: cambiarla reiniciaría el episodio.
    const src = React.useMemo(() => `${YOUTUBE_ORIGIN}/embed/${episode.id}?autoplay=1&playsinline=1&rel=0&enablejsapi=1${start > 0 ? `&start=${start}` : ''}&origin=${encodeURIComponent(window.location.origin)}`, []);
    const youtubeUrl = `https://www.youtube.com/watch?v=${episode.id}`;
    return (
        <div className={styles['player']}>
            <div className={styles['player-frame']}>
                {
                    failed ?
                        <div className={styles['player-error']}>
                            <div className={styles['player-error-text']}>{skipping ? text.skipping : text.cantPlay}</div>
                            <div className={styles['actions']}>
                                <a className={styles['button']} href={youtubeUrl} target={'_blank'} rel={'noopener noreferrer'}>{text.openYoutube}</a>
                                {
                                    onNext ?
                                        <button type={'button'} className={classnames(styles['button'], styles['secondary'])} onClick={onNext}>{text.nextEpisode}</button>
                                        :
                                        null
                                }
                            </div>
                        </div>
                        :
                        <iframe
                            ref={iframeRef}
                            className={styles['player-iframe']}
                            src={src}
                            title={episode.title}
                            allow={'autoplay; encrypted-media; picture-in-picture; fullscreen'}
                            allowFullScreen={true}
                            onLoad={onLoad}
                        />
                }
            </div>
            <div className={styles['player-bar']}>
                <div className={styles['player-title']}>{episode.title}</div>
                {
                    onNext ?
                        <button type={'button'} className={styles['player-button']} title={text.nextEpisode} aria-label={text.nextEpisode} onClick={onNext}>
                            <Icon className={styles['player-button-icon']} name={'next'} />
                        </button>
                        :
                        null
                }
                <button type={'button'} className={styles['player-button']} title={text.close} aria-label={text.close} onClick={onClose}>
                    <Icon className={styles['player-button-icon']} name={'close'} />
                </button>
            </div>
        </div>
    );
};

module.exports = PodcastPlayer;
