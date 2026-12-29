// Yammbo TV: tarjeta de «Continuar viendo» (inicio y #/continuewatching).

const React = require('react');
const PropTypes = require('prop-types');
const { useTranslation } = require('react-i18next');
const MetaItem = require('stremio/components/MetaItem');
const { useYamboUser } = require('stremio/common/useYamboUser');
const { detailHref, openChannel } = require('stremio/common/yamboOpenChannel');
const yamboWatching = require('stremio/common/yamboWatching');

const T = {
    es: { remove: 'Quitar de Continuar viendo', season: 'T' },
    en: { remove: 'Remove from Continue watching', season: 'S' },
    pt: { remove: 'Remover de Continuar assistindo', season: 'T' },
    fr: { remove: 'Retirer de Reprendre la lecture', season: 'S' },
};

const watchingHref = ({ meta_id, meta_type, video_id, season }) => {
    if (meta_type === 'tv') {
        return detailHref(meta_id);
    }
    const base = `#/detail/${meta_type}/${encodeURIComponent(meta_id)}`;
    if (!video_id) {
        return base;
    }
    return `${base}/${encodeURIComponent(video_id)}${meta_type === 'series' && season !== null ? `?season=${season}` : ''}`;
};

const YamboWatchingItem = ({ className, meta_id, meta_type, name, poster, video_id, season, episode, position, duration }) => {
    const { i18n } = useTranslation();
    const text = T[String(i18n && i18n.language || 'en').split('-')[0].toLowerCase()] || T.en;
    const user = useYamboUser();
    const premium = !!(user && user.subscription_active);
    const deepLinks = React.useMemo(() => ({
        metaDetailsStreams: watchingHref({ meta_id, meta_type, video_id, season })
    }), [meta_id, meta_type, video_id, season]);
    // Sin plan, el canal lleva a su ficha, que ya explica que es de Premium.
    const onClick = React.useCallback((event) => {
        if (meta_type === 'tv' && premium) {
            event.preventDefault();
            openChannel({ id: meta_id, name }, premium, () => null);
        }
    }, [meta_id, meta_type, name, premium]);
    const onDismissClick = React.useCallback((event) => {
        event.nativeEvent.selectPrevented = true;
        yamboWatching.remove(meta_id, meta_type);
    }, [meta_id, meta_type]);
    return (
        <MetaItem
            className={className}
            type={meta_type}
            name={name}
            poster={poster}
            posterShape={'poster'}
            label={season && episode ? `${text.season}${season} E${episode}` : null}
            progress={duration > 0 && position > 0 ? Math.min(100, Math.max(3, position / duration * 100)) : 0}
            deepLinks={deepLinks}
            onClick={onClick}
            dismissTitle={text.remove}
            onDismissClick={onDismissClick}
        />
    );
};

YamboWatchingItem.propTypes = {
    className: PropTypes.string,
    meta_id: PropTypes.string,
    meta_type: PropTypes.string,
    name: PropTypes.string,
    poster: PropTypes.string,
    video_id: PropTypes.string,
    season: PropTypes.number,
    episode: PropTypes.number,
    position: PropTypes.number,
    duration: PropTypes.number,
};

module.exports = YamboWatchingItem;
