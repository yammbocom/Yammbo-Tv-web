// Yammbo TV: página de una lista del usuario (Mi Biblioteca, Continuar viendo):
// título, filtros por tipo, cuadrícula y estados de carga, error y vacío.

const React = require('react');
const PropTypes = require('prop-types');
const classnames = require('classnames');
const { useTranslation } = require('react-i18next');
const { MainNavBars } = require('stremio/components');
// .library-container: la misma altura que las demás secciones (sin ella
// la barra de abajo bajaba en el iPhone al entrar en la biblioteca).
const styles = require('./styles');

const T = {
    en: {
        browse: 'Browse catalog',
        failed: 'Your list could not be loaded',
        retry: 'Try again',
        loading: 'Loading…',
        nothing: 'Nothing of this kind yet',
        filters: { all: 'All', movie: 'Movies', series: 'Series', tv: 'Channels' },
    },
    es: {
        browse: 'Explorar catálogo',
        failed: 'No se pudo cargar tu lista',
        retry: 'Reintentar',
        loading: 'Cargando…',
        nothing: 'Todavía no hay nada de este tipo',
        filters: { all: 'Todo', movie: 'Películas', series: 'Series', tv: 'Canales' },
    },
    pt: {
        browse: 'Explorar catálogo',
        failed: 'Não foi possível carregar sua lista',
        retry: 'Tentar novamente',
        loading: 'Carregando…',
        nothing: 'Ainda não há nada deste tipo',
        filters: { all: 'Tudo', movie: 'Filmes', series: 'Séries', tv: 'Canais' },
    },
    fr: {
        browse: 'Parcourir le catalogue',
        failed: 'Impossible de charger votre liste',
        retry: 'Réessayer',
        loading: 'Chargement…',
        nothing: 'Rien de ce type pour le moment',
        filters: { all: 'Tout', movie: 'Films', series: 'Séries', tv: 'Chaînes' },
    },
};

const kindOf = (item) => item.meta_type === 'movie' || item.meta_type === 'series' ? item.meta_type : 'tv';

const YamboTitles = ({ route, texts, items, status, onRetry, renderItem }) => {
    const { i18n } = useTranslation();
    const language = String(i18n && i18n.language || 'en').split('-')[0].toLowerCase();
    const tr = T[language] || T.en;
    const own = texts[language] || texts.en;
    const [selected, setSelected] = React.useState('all');
    // Los canales solo tienen filtro si hay alguno en la lista.
    const filters = items.some((item) => kindOf(item) === 'tv') ? ['all', 'movie', 'series', 'tv'] : ['all', 'movie', 'series'];
    const filter = filters.includes(selected) ? selected : 'all';
    const shown = filter === 'all' ? items : items.filter((item) => kindOf(item) === filter);

    return (
        <MainNavBars className={styles['library-container']} route={route}>
            <div className={styles['yammbo-library']}>
                <div className={styles['header']}>
                    <h1 className={styles['title']}>{own.title}</h1>
                    <div className={styles['filters']}>
                        {filters.map((f) => (
                            <button
                                key={f}
                                type={'button'}
                                className={classnames(styles['filter'], { [styles['selected']]: filter === f })}
                                aria-pressed={filter === f}
                                onClick={() => setSelected(f)}>
                                {tr.filters[f]}
                            </button>
                        ))}
                    </div>
                </div>

                {shown.length > 0 ? (
                    <div className={styles['grid']}>
                        {shown.map(renderItem)}
                    </div>
                ) : items.length > 0 ? (
                    <div className={styles['empty']}>{tr.nothing}</div>
                ) : status === 'loading' ? (
                    <div className={styles['empty']}>{tr.loading}</div>
                ) : status === 'failed' ? (
                    <div className={styles['empty']}>
                        <h2 className={styles['empty-title']}>{tr.failed}</h2>
                        <button type={'button'} className={styles['empty-button']} onClick={onRetry}>{tr.retry}</button>
                    </div>
                ) : (
                    <div className={styles['empty']}>
                        <h2 className={styles['empty-title']}>{own.empty_title}</h2>
                        <p className={styles['empty-body']}>{own.empty_body}</p>
                        {/* Yammbo: marca negro + blanco, botón blanco con texto negro. */}
                        <a href={'#/discover'} className={styles['empty-button']}>{tr.browse}</a>
                    </div>
                )}
            </div>
        </MainNavBars>
    );
};

YamboTitles.propTypes = {
    route: PropTypes.string,
    texts: PropTypes.object,
    items: PropTypes.array,
    status: PropTypes.string,
    onRetry: PropTypes.func,
    renderItem: PropTypes.func,
};

module.exports = YamboTitles;
