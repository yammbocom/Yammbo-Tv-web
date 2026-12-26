// Copyright (C) 2017-2023 Smart code 203358507

const React = require('react');
const { useTranslation } = require('react-i18next');
const PropTypes = require('prop-types');
const classnames = require('classnames');
const { useServices } = require('stremio/services');
const { useRouteFocused } = require('stremio-router');
const { withCoreSuspender } = require('stremio/common');
const yamboTelemetry = require('stremio/common/yamboTelemetry');
const useYamboOfficial = require('stremio/common/useYamboOfficial');
const { Button, VerticalNavBar, HorizontalNavBar, DelayedRenderer, Image, MetaPreview, ModalDialog } = require('stremio/components');
const StreamsList = require('./StreamsList');
const VideosList = require('./VideosList');
const useMetaDetails = require('./useMetaDetails');
const useSeason = require('./useSeason');
const useMetaExtensionTabs = require('./useMetaExtensionTabs');
const styles = require('./styles');

const MetaDetails = ({ urlParams, queryParams }) => {
    const { t, i18n } = useTranslation();
    const { core } = useServices();
    const metaDetails = useMetaDetails(urlParams);
    const [season, setSeason] = useSeason(urlParams, queryParams);
    const [tabs, metaExtension, clearMetaExtension] = useMetaExtensionTabs(metaDetails.metaExtensions);
    const [metaPath, streamPath] = React.useMemo(() => {
        return metaDetails.selected !== null ?
            [metaDetails.selected.metaPath, metaDetails.selected.streamPath]
            :
            [null, null];
    }, [metaDetails.selected]);
    const video = React.useMemo(() => {
        return streamPath !== null && metaDetails.metaItem !== null && metaDetails.metaItem.content.type === 'Ready' ?
            metaDetails.metaItem.content.content.videos.reduce((result, video) => {
                if (video.id === streamPath.id) {
                    return video;
                }

                return result;
            }, null)
            :
            null;
    }, [metaDetails.metaItem, streamPath]);
    // Yammbo TV: si la serie tiene versión propia se abre esa ficha, que se ve sin
    // el reproductor externo. Con un capítulo ya elegido, si solo tenemos temporadas
    // sueltas o en una película (los clásicos van en versión original), solo se
    // ofrece el botón.
    const routeFocused = useRouteFocused();
    const yamboOfficial = useYamboOfficial(urlParams.type, urlParams.id);
    const yamboOfficialText = useYamboOfficial.yamboOfficialText(i18n && i18n.language);
    React.useEffect(() => {
        // Con el reproductor encima, esta ficha sigue montada: no lo cierra.
        if (!routeFocused || !yamboOfficial || !yamboOfficial.fromStart || urlParams.type !== 'series') return;
        if (urlParams.videoId) {
            // Al volver de un capítulo de la ficha general se vuelve a su lista.
            useYamboOfficial.chooseGeneral(urlParams.id);
            return;
        }
        if (!useYamboOfficial.generalChosen.has(urlParams.id)) window.location.replace(yamboOfficial.official);
    }, [routeFocused, yamboOfficial, urlParams.type, urlParams.id, urlParams.videoId]);
    const yamboNotice = yamboOfficial === null ?
        null
        :
        yamboOfficial.official ?
            <Button className={styles['official-button']} href={yamboOfficial.official}>
                {yamboOfficialText.watch}
                {yamboOfficial.episodes ? ` · ${yamboOfficial.episodes} ${yamboOfficialText.episodes}` : null}
            </Button>
            :
            <Button className={styles['general-link']} href={yamboOfficial.general} onClick={() => useYamboOfficial.chooseGeneral(yamboOfficial.generalId)}>
                {yamboOfficialText.general}
            </Button>;
    // Yammbo TV: cuando window.YAMBO_USER presente (o detectable via session),
    // usar nuestro backend Laravel (/api/app-tv/library/toggle) en vez del Stremio Core dispatch.
    const [yamboInLibrary, setYamboInLibrary] = React.useState(null);

    const yamboGetUserId = React.useCallback(() => {
        if (typeof window === 'undefined') return Promise.resolve(0);
        var u = window.YAMBO_USER;
        if (u && u.id) return Promise.resolve(u.id);
        return fetch('/api/app-tv/whoami', { credentials: 'same-origin', headers: { 'Accept': 'application/json' } })
            .then(function (r) { return r.json(); })
            .then(function (d) {
                if (d && d.user && d.user.id) {
                    window.YAMBO_USER = d.user;
                    return d.user.id;
                }
                return 0;
            })
            .catch(function () { return 0; });
    }, []);

    const yamboPostToggle = React.useCallback((userId) => {
        const meta = metaDetails.metaItem.content.content;
        return fetch('/api/app-tv/library/toggle', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({
                user_id: userId,
                meta_id: meta.id,
                meta_type: meta.type === 'movie' ? 'movie' : (meta.type === 'series' ? 'series' : 'channel'),
                meta_name: meta.name || '',
                meta_poster: meta.poster || null,
                meta_background: meta.background || null,
                meta_year: meta.year ? String(meta.year) : null,
                meta_rating: meta.imdbRating ? parseFloat(meta.imdbRating) : null,
                meta_runtime: meta.runtime ? parseInt(meta.runtime, 10) : null,
                meta_genres: Array.isArray(meta.genres) ? meta.genres : null
            })
        }).then(function (r) { return r.json(); });
    }, [metaDetails]);

    // Sync yamboInLibrary state al montar y cuando cambia el meta
    React.useEffect(function () {
        if (metaDetails.metaItem === null || metaDetails.metaItem.content.type !== 'Ready') return;
        var meta = metaDetails.metaItem.content.content;
        var metaType = meta.type === 'movie' ? 'movie' : (meta.type === 'series' ? 'series' : 'channel');
        var metaId = meta.id;
        var cancelled = false;
        yamboGetUserId().then(function (userId) {
            if (cancelled || !userId) { if (!cancelled) setYamboInLibrary(null); return; }
            fetch('/api/app-tv/library/status?user_id=' + userId
                + '&meta_id=' + encodeURIComponent(metaId)
                + '&meta_type=' + encodeURIComponent(metaType), {
                credentials: 'same-origin',
                headers: { 'Accept': 'application/json' }
            }).then(function (r) { return r.json(); })
              .then(function (d) { if (!cancelled) setYamboInLibrary(!!(d && d.in_library)); })
              .catch(function () {});
        });
        return function () { cancelled = true; };
    }, [metaDetails.metaItem, yamboGetUserId]);

    // Yammbo TV: telemetría, una ficha vista por título (no por cada recarga del meta).
    const yamboViewedMetaId = metaDetails.metaItem !== null && metaDetails.metaItem.content.type === 'Ready' ?
        metaDetails.metaItem.content.content.id
        :
        null;
    React.useEffect(function () {
        if (yamboViewedMetaId === null) return;
        const meta = metaDetails.metaItem.content.content;
        yamboTelemetry.track('view_meta', {
            content: { id: meta.id, title: meta.name || null, kind: yamboTelemetry.kindFromType(meta.type) }
        });
    }, [yamboViewedMetaId]);

    const yamboToggle = React.useCallback(() => {
        if (metaDetails.metaItem === null || metaDetails.metaItem.content.type !== 'Ready') return false;
        // Optimistic flip based on current known state
        var prev = yamboInLibrary;
        if (prev !== null) setYamboInLibrary(!prev);
        yamboGetUserId().then(function (userId) {
            if (!userId) {
                if (prev !== null) setYamboInLibrary(prev); // rollback — sin usuario
                return;
            }
            yamboPostToggle(userId)
                .then(function (d) {
                    if (d && d.action === 'added') setYamboInLibrary(true);
                    else if (d && d.action === 'removed') setYamboInLibrary(false);
                })
                .catch(function (e) {
                    console.error('Yambo library toggle failed', e);
                    if (prev !== null) setYamboInLibrary(prev);
                });
        });
        return true; // prevent Stremio Core fallback
    }, [metaDetails, yamboInLibrary, yamboGetUserId, yamboPostToggle]);

    const addToLibrary = React.useCallback(() => {
        if (metaDetails.metaItem === null || metaDetails.metaItem.content.type !== 'Ready') {
            return;
        }

        if (yamboToggle()) return;

        core.transport.dispatch({
            action: 'Ctx',
            args: {
                action: 'AddToLibrary',
                args: metaDetails.metaItem.content.content
            }
        });
    }, [metaDetails, yamboToggle]);
    const removeFromLibrary = React.useCallback(() => {
        if (metaDetails.metaItem === null || metaDetails.metaItem.content.type !== 'Ready') {
            return;
        }

        if (yamboToggle()) return;

        core.transport.dispatch({
            action: 'Ctx',
            args: {
                action: 'RemoveFromLibrary',
                args: metaDetails.metaItem.content.content.id
            }
        });
    }, [metaDetails, yamboToggle]);
    const toggleNotifications = React.useCallback(() => {
        if (metaDetails.libraryItem) {
            core.transport.dispatch({
                action: 'Ctx',
                args: {
                    action: 'ToggleLibraryItemNotifications',
                    args: [metaDetails.libraryItem._id, !metaDetails.libraryItem.state.noNotif],
                }
            });
        }
    }, [metaDetails.libraryItem]);
    const seasonOnSelect = React.useCallback((event) => {
        setSeason(event.value);
    }, [setSeason]);
    const handleEpisodeSearch = React.useCallback((season, episode) => {
        const searchVideoHash = encodeURIComponent(`${urlParams.id}:${season}:${episode}`);
        const url = window.location.hash;

        const searchVideoPath = (urlParams.videoId === undefined || urlParams.videoId === null || urlParams.videoId === '') ?
            url + (!url.endsWith('/') ? '/' : '') + searchVideoHash
            : url.replace(encodeURIComponent(urlParams.videoId), searchVideoHash);

        window.location = searchVideoPath;
    }, [urlParams, window.location]);

    const renderBackgroundImageFallback = React.useCallback(() => null, []);
    const renderBackground = React.useMemo(() => !!(
        metaPath &&
        metaDetails?.metaItem &&
        metaDetails.metaItem.content.type !== 'Loading' &&
        typeof metaDetails.metaItem.content.content?.background === 'string' &&
        metaDetails.metaItem.content.content.background.length > 0
    ), [metaPath, metaDetails]);

    return (
        <div className={styles['metadetails-container']}>
            {
                renderBackground ?
                    <div className={styles['background-image-layer']}>
                        <Image
                            className={styles['background-image']}
                            src={metaDetails.metaItem.content.content.background}
                            renderFallback={renderBackgroundImageFallback}
                            alt={' '}
                        />
                    </div>
                    :
                    null
            }
            <HorizontalNavBar
                className={styles['nav-bar']}
                backButton={true}
                fullscreenButton={true}
                navMenu={true}
            />
            <div className={styles['metadetails-content']}>
                {
                    tabs.length > 0 ?
                        <VerticalNavBar
                            className={styles['vertical-nav-bar']}
                            tabs={tabs}
                            selected={metaExtension !== null ? metaExtension.url : null}
                        />
                        :
                        null
                }
                {
                    metaPath === null ?
                        <DelayedRenderer delay={500}>
                            <div className={styles['meta-message-container']}>
                                <Image className={styles['image']} src={require('/assets/images/empty.png')} alt={' '} />
                                <div className={styles['message-label']}>{t('ERR_NO_META_SELECTED')}</div>
                            </div>
                        </DelayedRenderer>
                        :
                        metaDetails.metaItem === null ?
                            <div className={styles['meta-message-container']}>
                                <Image className={styles['image']} src={require('/assets/images/empty.png')} alt={' '} />
                                <div className={styles['message-label']}>{t('ERR_NO_ADDONS_FOR_META')}</div>
                            </div>
                            :
                            metaDetails.metaItem.content.type === 'Err' ?
                                <div className={styles['meta-message-container']}>
                                    <Image className={styles['image']} src={require('/assets/images/empty.png')} alt={' '} />
                                    <div className={styles['message-label']}>{t('ERR_NO_META_FOUND')}</div>
                                </div>
                                :
                                metaDetails.metaItem.content.type === 'Loading' ?
                                    <MetaPreview.Placeholder className={styles['meta-preview']} />
                                    :
                                    <React.Fragment>
                                        <MetaPreview
                                            className={classnames(styles['meta-preview'], 'animation-fade-in')}
                                            name={metaDetails.metaItem.content.content.name}
                                            logo={metaDetails.metaItem.content.content.logo}
                                            runtime={metaDetails.metaItem.content.content.runtime}
                                            releaseInfo={metaDetails.metaItem.content.content.releaseInfo}
                                            released={metaDetails.metaItem.content.content.released}
                                            description={
                                                video !== null && typeof video.overview === 'string' && video.overview.length > 0 ?
                                                    video.overview
                                                    :
                                                    metaDetails.metaItem.content.content.description
                                            }
                                            links={metaDetails.metaItem.content.content.links}
                                            trailerStreams={metaDetails.metaItem.content.content.trailerStreams}
                                            inLibrary={yamboInLibrary !== null ? yamboInLibrary : metaDetails.metaItem.content.content.inLibrary}
                                            toggleInLibrary={(yamboInLibrary !== null ? yamboInLibrary : metaDetails.metaItem.content.content.inLibrary) ? removeFromLibrary : addToLibrary}
                                            metaId={metaDetails.metaItem.content.content.id}
                                            ratingInfo={metaDetails.ratingInfo}
                                        />
                                    </React.Fragment>
                }
                <div className={styles['spacing']} />
                {
                    streamPath !== null ?
                        <StreamsList
                            className={styles['streams-list']}
                            notice={yamboNotice}
                            streams={metaDetails.streams}
                            video={video}
                            type={streamPath.type}
                            onEpisodeSearch={handleEpisodeSearch}
                        />
                        :
                        metaPath !== null ?
                            <VideosList
                                className={styles['videos-list']}
                                notice={yamboNotice}
                                metaItem={metaDetails.metaItem}
                                libraryItem={metaDetails.libraryItem}
                                season={season}
                                selectedVideoId={metaDetails.libraryItem?.state?.video_id}
                                seasonOnSelect={seasonOnSelect}
                                toggleNotifications={toggleNotifications}
                            />
                            :
                            null
                }
            </div>
            {
                metaExtension !== null ?
                    <ModalDialog
                        className={styles['meta-extension-modal-container']}
                        title={metaExtension.name}
                        onCloseRequest={clearMetaExtension}>
                        <iframe
                            className={styles['meta-extension-modal-iframe']}
                            sandbox={'allow-forms allow-scripts allow-same-origin'}
                            src={metaExtension.url}
                        />
                    </ModalDialog>
                    :
                    null
            }
        </div>
    );
};

MetaDetails.propTypes = {
    urlParams: PropTypes.shape({
        type: PropTypes.string,
        id: PropTypes.string,
        videoId: PropTypes.string
    }),
    queryParams: PropTypes.instanceOf(URLSearchParams)
};

const MetaDetailsFallback = () => (
    <div className={styles['metadetails-container']}>
        <HorizontalNavBar
            className={styles['nav-bar']}
            backButton={true}
            fullscreenButton={true}
            navMenu={true}
        />
    </div>
);

module.exports = withCoreSuspender(MetaDetails, MetaDetailsFallback);
