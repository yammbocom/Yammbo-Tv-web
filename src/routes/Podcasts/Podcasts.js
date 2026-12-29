// Yammbo Tv: sección "Podcasts" (#/podcasts), una pestaña de la barra.
//
// Lee la API de Laravel del mismo origen (/api/app-tv/podcasts/*), sin pasar
// por el core. La API ya deja fuera los episodios que no se pueden reproducir.
// Los podcasts son gratis: aquí no hay aviso "Hazte Premium".

const React = require('react');
const { useTranslation } = require('react-i18next');
const { useProfile } = require('stremio/common');
const { MainNavBars } = require('stremio/components');
const { PODCAST_ID } = require('./podcastsApi');
const getText = require('./texts');
const Home = require('./Home');
const Detail = require('./Detail');
const { Message } = require('./parts');
const styles = require('./styles');

// Altura a la que se dejó la lista, para volver al mismo sitio desde una ficha.
let listScroll = 0;

const Podcasts = ({ urlParams }) => {
    const { i18n } = useTranslation();
    const profile = useProfile();
    const uid = profile.auth !== null && profile.auth.user ? profile.auth.user._id : 'guest';
    const text = React.useMemo(() => getText(i18n.language), [i18n.language]);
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
    const inList = React.useRef(id === null);
    inList.current = id === null;
    React.useLayoutEffect(() => {
        if (id !== null && scrollContainerRef.current) {
            scrollContainerRef.current.scrollTop = 0;
        }
    }, [id]);
    const onScroll = React.useCallback((event) => {
        if (inList.current && event.target === scrollContainerRef.current) {
            listScroll = event.target.scrollTop;
        }
    }, []);
    const onReady = React.useCallback((top) => {
        if (scrollContainerRef.current) {
            scrollContainerRef.current.scrollTop = typeof top === 'number' ? top : listScroll;
        }
    }, []);
    return (
        <MainNavBars className={styles['podcasts-container']} route={'podcasts'}>
            <div ref={scrollContainerRef} className={styles['podcasts-content']} onScroll={onScroll}>
                {
                    id === null ?
                        <Home key={uid} text={text} uid={uid} onReady={onReady} />
                        :
                        PODCAST_ID.test(id) ?
                            <Detail key={id} id={id} text={text} uid={uid} />
                            :
                            <Message text={text.notFound} />
                }
            </div>
        </MainNavBars>
    );
};

module.exports = Podcasts;
