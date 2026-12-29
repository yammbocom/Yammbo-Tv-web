// Yammbo TV: parte de arriba del inicio: carrusel, «Continuar viendo», estrenos y
// filas propias. Cada título sale una sola vez (lo garantiza /extras/home.json).

const React = require('react');
const PropTypes = require('prop-types');
const classnames = require('classnames');
const { useTranslation } = require('react-i18next');
const { MetaItem, MetaRow } = require('stremio/components');
const { openFromList, podcastHref } = require('stremio/routes/Podcasts/parts');
const YamboWatchingRow = require('./YamboWatchingRow');
const HomeHero = require('./HomeHero');
const CinemaRow = require('./CinemaRow');
const { PODCASTS_URL, TEXTS, languageOf, useJson, detailHref, discoverHref } = require('./homeApi');
const styles = require('./home-styles');

// El podcast del carrusel va detrás de estas diapositivas.
const PODCAST_SLIDE_AT = 5;
const MAX_PODCASTS = 20;
const getKey = (item) => item.id;

const podcastSlide = (podcast) => ({
    id: podcast.id,
    kind: 'podcast',
    name: podcast.title,
    author: podcast.author,
    description: podcast.description,
    episodes: podcast.count,
    latest: podcast.latest.id,
    image: podcast.cover,
});

const BoardHome = React.memo(({ rowClassName, home }) => {
    const { i18n } = useTranslation();
    const language = languageOf(i18n && i18n.language);
    const text = TEXTS[language];
    const { data: podcasts } = useJson(PODCASTS_URL);
    const featured = React.useMemo(() => {
        const list = podcasts && Array.isArray(podcasts.featured) ? podcasts.featured : [];
        return list.find((podcast) => podcast && podcast.cover && podcast.description && podcast.latest && podcast.latest.id) || null;
    }, [podcasts]);
    const slides = React.useMemo(() => {
        const own = home.data && Array.isArray(home.data.hero) ? home.data.hero : [];
        return featured === null || own.length === 0 ?
            own
            :
            [...own.slice(0, PODCAST_SLIDE_AT), podcastSlide(featured), ...own.slice(PODCAST_SLIDE_AT)];
    }, [home.data, featured]);
    const rows = React.useMemo(() => {
        const own = home.data && Array.isArray(home.data.rows) ? home.data.rows : [];
        return own
            .filter((row) => row && Array.isArray(row.items) && row.items.length > 0 && text.rows[row.key])
            .map((row) => ({
                key: row.key,
                shape: row.items[0].posterShape,
                catalog: {
                    items: row.items.map((item) => ({ ...item, deepLinks: { metaDetailsStreams: detailHref(item) } })),
                    deepLinks: row.catalog ? { discover: discoverHref(row.type, row.catalog) } : null
                }
            }));
    }, [home.data, text]);
    const podcastCatalog = React.useMemo(() => {
        const seen = new Set(featured !== null ? [featured.id] : []);
        const items = (podcasts && Array.isArray(podcasts.rows) ? podcasts.rows : [])
            .flatMap((row) => row && Array.isArray(row.items) ? row.items : [])
            .filter((podcast) => podcast && podcast.cover && !seen.has(podcast.id) && seen.add(podcast.id))
            .slice(0, MAX_PODCASTS)
            .map((podcast) => ({
                id: podcast.id,
                type: 'podcast',
                name: podcast.title,
                poster: podcast.cover,
                posterShape: 'square',
                deepLinks: { metaDetailsStreams: podcastHref(podcast.id) },
                onClick: () => openFromList(podcast.id)
            }));
        return { items, deepLinks: { discover: '#/podcasts' } };
    }, [podcasts, featured]);
    const row = classnames(rowClassName, 'animation-fade-in');
    return (
        <div className={styles['home']}>
            {
                slides.length > 0 ?
                    <HomeHero slides={slides} text={text} />
                    :
                    home.data === null && !home.failed ?
                        <div className={classnames(styles['hero'], styles['hero-placeholder'])} />
                        :
                        null
            }
            <YamboWatchingRow className={row} />
            <CinemaRow className={row} text={text} language={language} />
            {
                rows.map(({ key, catalog }) => (
                    <MetaRow key={key} className={row} title={text.rows[key]} catalog={catalog} itemComponent={MetaItem} itemKey={getKey} limit={catalog.items.length} scrollable={true} />
                ))
            }
            {
                podcastCatalog.items.length > 0 ?
                    <MetaRow className={row} title={text.rows.podcasts} catalog={podcastCatalog} itemComponent={MetaItem} itemKey={getKey} limit={MAX_PODCASTS} scrollable={true} />
                    :
                    null
            }
        </div>
    );
});

BoardHome.displayName = 'BoardHome';

BoardHome.propTypes = {
    rowClassName: PropTypes.string,
    home: PropTypes.object,
};

module.exports = BoardHome;
