// Yammbo TV: estrenos en cines y próximamente. La tarjeta abre el tráiler oficial, la
// sinopsis y dónde verla; la película no se reproduce aquí.

const React = require('react');
const PropTypes = require('prop-types');
const { MetaItem, MetaRow, ModalDialog } = require('stremio/components');
const { cinemaUrl, useJson } = require('./homeApi');
const styles = require('./home-styles');

const TRAILER = /^[\w-]{11}$/;
const getKey = (item) => item.id;

const formatDate = (date, language, options) => {
    try {
        return new Intl.DateTimeFormat(language, { timeZone: 'UTC', ...options }).format(new Date(`${date}T00:00:00Z`));
    } catch (_) {
        return date;
    }
};

const CinemaDialog = ({ movie, text, language, onClose }) => {
    const date = formatDate(movie.date, language, { day: 'numeric', month: 'long', year: 'numeric' });
    const meta = [
        `${movie.status === 'soon' ? text.from : text.since} ${date}`,
        Array.isArray(movie.genres) ? movie.genres.join(', ') : null,
        movie.runtime > 0 ? `${movie.runtime} min` : null,
    ].filter(Boolean).join(' · ');
    const src = `https://www.youtube-nocookie.com/embed/${movie.trailer}?autoplay=1&playsinline=1&rel=0&hl=${language}`;
    return (
        <ModalDialog className={styles['cinema-modal']} onCloseRequest={onClose}>
            <div className={styles['trailer']}>
                <iframe
                    className={styles['trailer-frame']}
                    src={src}
                    title={`${text.trailer}: ${movie.title}`}
                    allow={'autoplay; encrypted-media; fullscreen; picture-in-picture'}
                    referrerPolicy={'strict-origin-when-cross-origin'}
                    allowFullScreen={true}
                />
            </div>
            <div className={styles['cinema-info']}>
                <h2 className={styles['cinema-title']}>{movie.title}</h2>
                <div className={styles['cinema-meta']}>{meta}</div>
                <p className={styles['cinema-overview']}>{movie.overview}</p>
                {
                    movie.providers.length > 0 ?
                        <div className={styles['cinema-where']}>
                            <div className={styles['cinema-where-title']}>{text.where}</div>
                            <div className={styles['providers']}>
                                {
                                    movie.providers.map(({ name, logo }) => (
                                        <span key={name} className={styles['provider']}>
                                            {logo ? <img className={styles['provider-logo']} src={logo} alt={''} loading={'lazy'} /> : null}
                                            {name}
                                        </span>
                                    ))
                                }
                            </div>
                            {
                                movie.watchUrl ?
                                    <a className={styles['cinema-link']} href={movie.watchUrl} target={'_blank'} rel={'noopener noreferrer'}>{text.offers} (JustWatch)</a>
                                    :
                                    null
                            }
                        </div>
                        :
                        null
                }
            </div>
        </ModalDialog>
    );
};

CinemaDialog.propTypes = {
    movie: PropTypes.object,
    text: PropTypes.object,
    language: PropTypes.string,
    onClose: PropTypes.func,
};

const CinemaRow = ({ className, text, language }) => {
    const { data } = useJson(cinemaUrl(language));
    const [open, setOpen] = React.useState(null);
    const onClose = React.useCallback(() => setOpen(null), []);
    const catalog = React.useMemo(() => ({
        items: (data && Array.isArray(data.items) ? data.items : [])
            .filter((movie) => movie && TRAILER.test(movie.trailer) && Array.isArray(movie.providers))
            .map((movie) => ({
                id: movie.id,
                type: 'movie',
                name: movie.title,
                poster: movie.poster,
                posterShape: 'poster',
                label: movie.status === 'soon' ? formatDate(movie.date, language, { day: 'numeric', month: 'short' }) : movie.streaming || text.inCinemas,
                onClick: () => setOpen(movie),
            }))
    }), [data, text, language]);
    return catalog.items.length > 0 ?
        <React.Fragment>
            <MetaRow className={className} title={text.rows.cinema} catalog={catalog} itemComponent={MetaItem} itemKey={getKey} limit={catalog.items.length} scrollable={true} />
            {open !== null ? <CinemaDialog movie={open} text={text} language={language} onClose={onClose} /> : null}
        </React.Fragment>
        :
        null;
};

CinemaRow.propTypes = {
    className: PropTypes.string,
    text: PropTypes.object,
    language: PropTypes.string,
};

module.exports = CinemaRow;
