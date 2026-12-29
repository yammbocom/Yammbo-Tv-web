// Copyright (C) 2017-2023 Smart code 203358507

const React = require('react');
const PropTypes = require('prop-types');
const classnames = require('classnames');
const debounce = require('lodash.debounce');
const langs = require('langs');
const { useTranslation } = require('react-i18next');
const { useRouteFocused } = require('stremio-router');
const { useServices } = require('stremio/services');
const { onFileDrop, useSettings, useProfile, useFullscreen, useBinaryState, useToast, useStreamingServer, withCoreSuspender, CONSTANTS, useShell, usePlatform, onShortcut, useYamboUser } = require('stremio/common');
const { HorizontalNavBar, Transition, ContextMenu } = require('stremio/components');
const { yamboPaywallText, yamboEmbedBlockedText } = require('stremio/common/yamboPaywall');
const yamboTelemetry = require('stremio/common/yamboTelemetry');
const useYamboOfficial = require('stremio/common/useYamboOfficial');
const BufferingLoader = require('./BufferingLoader');
const VolumeChangeIndicator = require('./VolumeChangeIndicator');
const Error = require('./Error');
const ControlBar = require('./ControlBar');
const NextVideoPopup = require('./NextVideoPopup');
const StatisticsMenu = require('./StatisticsMenu');
const OptionsMenu = require('./OptionsMenu');
const SubtitlesMenu = require('./SubtitlesMenu');
const { default: AudioMenu } = require('./AudioMenu');
const SpeedMenu = require('./SpeedMenu');
const { default: SideDrawerButton } = require('./SideDrawerButton');
const { default: SideDrawer } = require('./SideDrawer');
const usePlayer = require('./usePlayer');
const useStatistics = require('./useStatistics');
const useVideo = require('./useVideo');
const useYamboWatching = require('./useYamboWatching');
const styles = require('./styles');
const Video = require('./Video');
const { default: Indicator } = require('./Indicator/Indicator');

// Yammbo TV: hosters cuyas páginas embed devuelve el backend (ComxService::streams).
const YAMMBO_EMBED_HOSTS = ['api.moviemaster.lat', 'www.youtube-nocookie.com', 'www.youtube.com'];
// CDNs de los que tira el embed de MovieMaster. Si el navegador no puede
// alcanzarlos (TLS bloqueado por el ISP/wifi), el iframe carga pero no reproduce.
const YAMMBO_EMBED_PROBE_CDNS = ['https://latgw.fun/', 'https://stream.andromedans.live/'];

// Prueba de alcance sin CORS: cualquier respuesta HTTP resuelve; solo rechaza
// si falla la red/TLS. Devuelve false tambien si tarda mas de 6 s.
const yammboProbeUrl = (url) => new Promise((resolve) => {
    let done = false;
    const finish = (ok) => { if (!done) { done = true; resolve(ok); } };
    const timer = setTimeout(() => finish(false), 6000);
    try {
        window.fetch(url, { mode: 'no-cors', cache: 'no-store' })
            .then(() => { clearTimeout(timer); finish(true); })
            .catch(() => { clearTimeout(timer); finish(false); });
    } catch (e) {
        clearTimeout(timer);
        finish(false);
    }
});

const findTrackByLang = (tracks, lang) => tracks.find((track) => track.lang === lang || langs.where('1', track.lang)?.[2] === lang);
const findTrackById = (tracks, id) => tracks.find((track) => track.id === id);

const Player = ({ urlParams, queryParams }) => {
    const { t, i18n } = useTranslation();
    const services = useServices();
    const shell = useShell();
    const forceTranscoding = React.useMemo(() => {
        return queryParams.has('forceTranscoding');
    }, [queryParams]);
    const profile = useProfile();
    const yamboUser = useYamboUser();
    const [player, videoParamsChanged, streamStateChanged, timeChanged, seek, pausedChanged, ended, nextVideo] = usePlayer(urlParams);
    // Yammbo TV: los streams CO-MX llevan la página embed en `url` (nunca vídeo
    // directo: el hoster sólo acepta IP residencial, no la del VPS) y se montan
    // en un iframe. El hint `yammboEmbed` puede no llegar (el core descarta
    // campos desconocidos), así que además se detecta que la url no sea un vídeo
    // directo (.m3u8/.mp4...). Solo se embeben páginas https de los hosters que
    // devuelve el backend (ComxService::streams): la url sale del enlace
    // #/player/<stream>, así que sin esta lista cualquiera podía montar su página
    // (o un javascript:) a pantalla completa bajo yammbo.tv.
    const yammboSelectedStream = player && player.selected ? player.selected.stream : null;
    const yammboFree = !!(yammboSelectedStream && yammboSelectedStream.behaviorHints && yammboSelectedStream.behaviorHints.yammboFree === true);
    const yammboEmbedUrl = (() => {
        const stream = yammboSelectedStream;
        if (!stream) {
            return null;
        }
        const url = typeof stream.url === 'string' ? stream.url : '';
        if (url.length === 0) {
            return null;
        }
        const hinted = stream.behaviorHints && stream.behaviorHints.yammboEmbed === true;
        const notVideo = !/\.(m3u8|mp4|mkv|webm|ts|mov|avi|flv)([?#]|$)/i.test(url);
        if (!hinted && !notVideo) {
            return null;
        }
        try {
            const parsed = new URL(url);
            return parsed.protocol === 'https:' && YAMMBO_EMBED_HOSTS.includes(parsed.hostname) ? parsed.href : null;
        } catch (e) {
            return null;
        }
    })();
    const yammboPremium = !!(yamboUser && yamboUser.subscription_active);
    const yammboEmbedIsYouTube = !!yammboEmbedUrl && /(^|\.)youtube(-nocookie)?\.com$/.test((() => {
        try { return new URL(yammboEmbedUrl).hostname; } catch (e) { return ''; }
    })());
    const yammboFreePlayback = yammboFree || yammboEmbedIsYouTube;
    // Lo de YouTube es gratis para todos: sus normas no dejan cobrar por verlo aquí.
    const yammboCanEmbed = yammboPremium || yammboEmbedIsYouTube;
    const yammboPaywall = yamboPaywallText(i18n && i18n.language);
    // El reproductor externo falla a veces: si la serie tiene versión propia se abre
    // esa; si se pidió la general, la barra de arriba lleva a la propia.
    const yamboOfficial = useYamboOfficial(urlParams.type, urlParams.id);
    const yamboOfficialHref = yammboPremium && yammboEmbedUrl && !yammboEmbedIsYouTube && yamboOfficial ? yamboOfficial.official || null : null;
    const yammboEmbedNotice = yamboEmbedBlockedText(i18n && i18n.language);
    // Yammbo TV: la TV en vivo (canales yiptv:..., Worker /iptv/*) es solo Premium.
    // Se detecta por el id de la ruta #/player/<stream>/<t>/<t>/tv/<id>/<videoId>
    // (urlParams, ya decodificado y disponible antes de que cargue el core), o por
    // venir del manifest /iptv/. Los trailers (stream.ytId) nunca se bloquean.
    const yammboLiveLocked = !yammboPremium && !(player.selected && player.selected.stream && player.selected.stream.ytId) && (
        [urlParams.id, urlParams.videoId].some((id) => typeof id === 'string' && id.startsWith('yiptv:')) ||
        [urlParams.streamTransportUrl, urlParams.metaTransportUrl].some((url) => typeof url === 'string' && url.includes('/iptv/manifest.json'))
    );
    const yammboNoVideo = !!yammboEmbedUrl || yammboLiveLocked;
    const [settings] = useSettings();
    const streamingServer = useStreamingServer();
    const statistics = useStatistics(player, streamingServer);
    const video = useVideo();
    const routeFocused = useRouteFocused();
    useYamboOfficial.useOpenOfficial(yamboOfficial, urlParams.id, routeFocused && !!yammboEmbedUrl && !yammboEmbedIsYouTube);
    const platform = usePlatform();
    const toast = useToast();

    // Yammbo TV: telemetría de reproducción. El id es el de la serie/película (urlParams.id),
    // no el del episodio; el episodio sale del videoId. Solo cuenta si el vídeo avanza de verdad.
    const yamboMeta = player.metaItem && player.metaItem.type === 'Ready' ? player.metaItem.content : null;
    const yamboPlayId = typeof urlParams.id === 'string' ? urlParams.id : null;
    const yamboPlayTitle = yamboMeta ? yamboMeta.name : null;
    const yamboPlayKind = yamboTelemetry.kindFromType(yamboMeta ? yamboMeta.type : urlParams.type);
    const yamboPlayEpisode = (() => {
        if (yamboPlayKind !== 'series' || typeof urlParams.videoId !== 'string') {
            return null;
        }
        const episode = yamboMeta ? yamboMeta.videos.find((v) => v.id === urlParams.videoId) : null;
        if (episode && episode.season && episode.episode) {
            return `T${episode.season}E${episode.episode}`;
        }
        const parts = /^[^:]+:(\d+):(\d+)$/.exec(urlParams.videoId);
        return parts ? `T${parts[1]}E${parts[2]}` : null;
    })();
    // Embed (iframe): la clave es url + contenido + capítulo; al cambiar de
    // capítulo el core aún devuelve un rato la url del anterior y no debe
    // heredar su estado de reproducción. Ya no se da por reproducido al cargar
    // el iframe: solo cuando el reproductor manda mm:time (evento documentado).
    const yamboEmbedKey = `${yammboEmbedUrl || ''}|${yamboPlayId || ''}|${yamboPlayEpisode || ''}`;
    // Si ni latgw.fun ni stream.andromedans.live responden desde este navegador,
    // el ISP/wifi esta bloqueando los CDN del proveedor: aviso claro al usuario
    // y no se cuenta la sesion como reproduciendo (telemetria).
    const [yammboEmbedBlocked, setYammboEmbedBlocked] = React.useState(false);
    const [yammboEmbedProbeTick, setYammboEmbedProbeTick] = React.useState(0);
    const yammboEmbedReportedRef = React.useRef(null);
    const yammboEmbedFrameRef = React.useRef(null);
    const yammboEmbedPlayingRef = React.useRef(false);
    const [yammboEmbedPlaying, setYammboEmbedPlaying] = React.useState(false);
    React.useEffect(() => {
        setYammboEmbedBlocked(false);
        if (!yammboEmbedUrl || !yammboCanEmbed) {
            return undefined;
        }
        let cancelled = false;
        const probes = yammboEmbedIsYouTube ? [yammboEmbedUrl] : [yammboEmbedUrl].concat(YAMMBO_EMBED_PROBE_CDNS);
        Promise.all(probes.map(yammboProbeUrl)).then((results) => {
            if (cancelled) {
                return;
            }
            const playerOk = !!results[0];
            const anyContentCdnOk = results.slice(1).some(Boolean);
            const blocked = yammboEmbedIsYouTube ? !playerOk : (!playerOk || !anyContentCdnOk);
            // Si el reproductor ya mando mm:time, estaba reproduciendo de verdad.
            setYammboEmbedBlocked(blocked && !yammboEmbedPlayingRef.current);
            if (blocked && !yammboEmbedPlayingRef.current && yammboEmbedReportedRef.current !== yammboEmbedUrl) {
                yammboEmbedReportedRef.current = yammboEmbedUrl;
                yamboTelemetry.trackError('embed_blocked', playerOk ? 'cdn unreachable' : 'player unreachable');
            }
        }).catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [yammboEmbedUrl, yammboCanEmbed, yammboEmbedProbeTick, yammboEmbedIsYouTube]);
    const [yammboEmbedLoads, setYammboEmbedLoads] = React.useState(0);
    const yamboWatching = useYamboWatching({
        urlParams,
        meta: yamboMeta,
        streamVideoId: player.selected?.streamRequest?.path?.id ?? null,
        enabled: !yammboLiveLocked && !player.selected?.stream?.ytId,
        video,
        embedUrl: yammboEmbedUrl,
        embedIsYouTube: yammboEmbedIsYouTube,
        embedFrameRef: yammboEmbedFrameRef,
        embedLoads: yammboEmbedLoads,
        attempt: yammboEmbedProbeTick,
    });
    // Solo YouTube admite empezar en un segundo concreto.
    const yammboEmbedSrc = React.useMemo(() => {
        if (!yammboEmbedUrl || !yammboEmbedIsYouTube) {
            return yammboEmbedUrl;
        }
        if (!yamboWatching.ready) {
            return null;
        }
        const url = new URL(yammboEmbedUrl);
        if (yamboWatching.resume > 0) {
            url.searchParams.set('start', yamboWatching.resume);
        }
        return url.href;
    }, [yammboEmbedUrl, yammboEmbedIsYouTube, yamboWatching.ready, yamboWatching.resume]);
    // Eventos documentados del reproductor MovieMaster: mm:time (una vez por
    // segundo mientras reproduce de verdad) y mm:ended. Solo contamos la sesion
    // como reproduciendo cuando llega mm:time, no solo por cargar el iframe.
    React.useEffect(() => {
        yammboEmbedPlayingRef.current = false;
        setYammboEmbedPlaying(false);
        if (!yammboEmbedUrl) {
            return undefined;
        }
        const onMessage = (event) => {
            if (event.origin !== 'https://api.moviemaster.lat') {
                return;
            }
            const frame = yammboEmbedFrameRef.current;
            if (frame && event.source && event.source !== frame.contentWindow) {
                return;
            }
            if (event.data === 'mm:ended') {
                yamboWatching.ended();
                yammboEmbedPlayingRef.current = false;
                setYammboEmbedPlaying(false);
                return;
            }
            const data = event.data;
            if (data && data.type === 'mm:time' && typeof data.currentTime === 'number' && data.currentTime > 0) {
                yamboWatching.report(data.currentTime, 0);
                yammboEmbedPlayingRef.current = true;
                setYammboEmbedPlaying(true);
                setYammboEmbedBlocked(false);
            }
        };
        window.addEventListener('message', onMessage);
        return () => {
            window.removeEventListener('message', onMessage);
        };
    }, [yammboEmbedUrl, yamboEmbedKey, yammboEmbedProbeTick]);
    const yamboPlaying = yammboEmbedUrl ?
        yammboEmbedPlaying && !yammboEmbedBlocked
        :
        !yammboNoVideo && video.state.paused === false && !video.state.buffering && video.state.time > 0;
    React.useEffect(() => {
        if (yamboPlayId !== null) {
            yamboTelemetry.playUpdate({ id: yamboPlayId, title: yamboPlayTitle, kind: yamboPlayKind, episode: yamboPlayEpisode }, yamboPlaying, !!yammboEmbedUrl);
        }
    }, [yamboPlayId, yamboPlayTitle, yamboPlayKind, yamboPlayEpisode, yamboPlaying, !!yammboEmbedUrl]);
    // Al salir del reproductor o cambiar de capítulo se cierra la sesión (si no terminó antes).
    React.useEffect(() => {
        return () => yamboTelemetry.playEnd('stopped');
    }, [urlParams.id, urlParams.videoId]);

    const [seeking, setSeeking] = React.useState(false);

    const [casting, setCasting] = React.useState(() => {
        return services.chromecast.active && services.chromecast.transport.getCastState() === cast.framework.CastState.CONNECTED;
    });
    const playbackDevices = React.useMemo(() => streamingServer.playbackDevices !== null && streamingServer.playbackDevices.type === 'Ready' ? streamingServer.playbackDevices.content : [], [streamingServer]);

    const bufferingRef = React.useRef();
    const errorRef = React.useRef();

    const [immersed, setImmersed] = React.useState(true);
    const setImmersedDebounced = React.useCallback(debounce(setImmersed, 3000), []);
    const [fullscreen, requestFullscreen, exitFullscreen, toggleFullscreen] = useFullscreen();

    const [optionsMenuOpen, , closeOptionsMenu, toggleOptionsMenu] = useBinaryState(false);
    const [subtitlesMenuOpen, , closeSubtitlesMenu, toggleSubtitlesMenu] = useBinaryState(false);
    const [audioMenuOpen, , closeAudioMenu, toggleAudioMenu] = useBinaryState(false);
    const [speedMenuOpen, , closeSpeedMenu, toggleSpeedMenu] = useBinaryState(false);
    const [statisticsMenuOpen, , closeStatisticsMenu, toggleStatisticsMenu] = useBinaryState(false);
    const [nextVideoPopupOpen, openNextVideoPopup, closeNextVideoPopup] = useBinaryState(false);
    const [sideDrawerOpen, , closeSideDrawer, toggleSideDrawer] = useBinaryState(false);
    // Yammbo TV: the drawer is still sliding out when the core starts loading the
    // next item (zapping between live channels), and metaItem.content is undefined
    // until it is Ready. Hand the drawer the last ready meta so it cannot crash.
    const sideDrawerMetaItemRef = React.useRef(null);
    if (player.metaItem?.type === 'Ready') {
        sideDrawerMetaItemRef.current = player.metaItem.content;
    }

    const menusOpen = React.useMemo(() => {
        return optionsMenuOpen || subtitlesMenuOpen || audioMenuOpen || speedMenuOpen || statisticsMenuOpen || sideDrawerOpen;
    }, [optionsMenuOpen, subtitlesMenuOpen, audioMenuOpen, speedMenuOpen, statisticsMenuOpen, sideDrawerOpen]);

    const closeMenus = React.useCallback(() => {
        closeOptionsMenu();
        closeSubtitlesMenu();
        closeAudioMenu();
        closeSpeedMenu();
        closeStatisticsMenu();
        closeSideDrawer();
    }, []);

    const overlayHidden = React.useMemo(() => {
        return immersed && !casting && video.state.paused !== null && !video.state.paused && !menusOpen && !nextVideoPopupOpen;
    }, [immersed, casting, video.state.paused, menusOpen, nextVideoPopupOpen]);

    const nextVideoPopupDismissed = React.useRef(false);
    const defaultSubtitlesSelected = React.useRef(false);
    const subtitlesEnabled = React.useRef(true);
    const defaultAudioTrackSelected = React.useRef(false);
    const [error, setError] = React.useState(null);

    const isNavigating = React.useRef(false);

    const onImplementationChanged = React.useCallback(() => {
        video.setSubtitlesSize(settings.subtitlesSize);
        video.setSubtitlesOffset(settings.subtitlesOffset);
        video.setSubtitlesTextColor(settings.subtitlesTextColor);
        video.setSubtitlesBackgroundColor(settings.subtitlesBackgroundColor);
        video.setSubtitlesOutlineColor(settings.subtitlesOutlineColor);
    }, [settings]);

    const handleNextVideoNavigation = React.useCallback((deepLinks, bingeWatching, ended) => {
        if (ended) {
            if (bingeWatching) {
                if (deepLinks.player) {
                    isNavigating.current = true;
                    window.location.replace(deepLinks.player);
                } else if (deepLinks.metaDetailsStreams) {
                    isNavigating.current = true;
                    window.location.replace(deepLinks.metaDetailsStreams);
                }
            } else {
                window.history.back();
            }
        } else {
            if (deepLinks.player) {
                isNavigating.current = true;
                window.location.replace(deepLinks.player);
            } else if (deepLinks.metaDetailsStreams) {
                isNavigating.current = true;
                window.location.replace(deepLinks.metaDetailsStreams);
            }
        }
    }, []);

    const onEnded = React.useCallback(() => {
        // here we need to explicitly check for isNavigating.current
        // the ended event can be called multiple times by MPV inside Shell
        if (isNavigating.current) {
            return;
        }

        yamboTelemetry.playEnd('ended');
        yamboWatching.ended();
        ended();
        if (window.playerNextVideo !== null) {
            nextVideo();

            const deepLinks = window.playerNextVideo.deepLinks;
            handleNextVideoNavigation(deepLinks, profile.settings.bingeWatching, true);

        } else {
            window.history.back();
        }
    }, []);

    const onError = React.useCallback((error) => {
        console.error('Player', error);
        yamboTelemetry.trackError('player', error && error.message);
        if (error.critical) {
            yamboTelemetry.playEnd('error');
            setError(error);
        } else {
            toast.show({
                type: 'error',
                title: t('ERROR'),
                message: error.message,
                timeout: 3000
            });
        }
    }, []);

    const onSubtitlesTrackLoaded = React.useCallback(() => {
        toast.show({
            type: 'success',
            title: t('PLAYER_SUBTITLES_LOADED'),
            message: t('PLAYER_SUBTITLES_LOADED_EMBEDDED'),
            timeout: 3000
        });
    }, []);

    const onExtraSubtitlesTrackLoaded = React.useCallback((track) => {
        toast.show({
            type: 'success',
            title: t('PLAYER_SUBTITLES_LOADED'),
            message:
                track.exclusive ? t('PLAYER_SUBTITLES_LOADED_EXCLUSIVE') :
                    track.local ? t('PLAYER_SUBTITLES_LOADED_LOCAL') :
                        t('PLAYER_SUBTITLES_LOADED_ORIGIN', { origin: track.origin }),
            timeout: 3000
        });
    }, []);

    const onExtraSubtitlesTrackAdded = React.useCallback((track) => {
        if (track.local) {
            video.setExtraSubtitlesTrack(track.id);
        }
    }, []);

    const onPlayRequested = React.useCallback(() => {
        video.setPaused(false);
        setSeeking(false);
    }, []);

    const onPlayRequestedDebounced = React.useCallback(debounce(onPlayRequested, 200), []);

    const onPauseRequested = React.useCallback(() => {
        video.setPaused(true);
    }, []);

    const onPauseRequestedDebounced = React.useCallback(debounce(onPauseRequested, 200), []);
    const onMuteRequested = React.useCallback(() => {
        video.setMuted(true);
    }, []);

    const onUnmuteRequested = React.useCallback(() => {
        video.setMuted(false);
    }, []);

    const onVolumeChangeRequested = React.useCallback((volume) => {
        video.setVolume(volume);
    }, []);

    const onSeekRequested = React.useCallback((time) => {
        video.setTime(time);
        seek(time, video.state.duration, video.state.manifest?.name);
    }, [video.state.duration, video.state.manifest]);

    const onPlaybackSpeedChanged = React.useCallback((rate) => {
        video.setPlaybackSpeed(rate);
    }, []);

    const onSubtitlesTrackSelected = React.useCallback((id) => {
        video.setSubtitlesTrack(id);
        streamStateChanged({
            subtitleTrack: {
                id,
                embedded: true,
            },
        });
    }, [streamStateChanged]);

    const onExtraSubtitlesTrackSelected = React.useCallback((id) => {
        video.setExtraSubtitlesTrack(id);
        streamStateChanged({
            subtitleTrack: {
                id,
                embedded: false,
            },
        });
    }, [streamStateChanged]);

    const onAudioTrackSelected = React.useCallback((id) => {
        video.setAudioTrack(id);
        streamStateChanged({
            audioTrack: {
                id,
            },
        });
    }, [streamStateChanged]);

    const onExtraSubtitlesDelayChanged = React.useCallback((delay) => {
        video.setSubtitlesDelay(delay);
        streamStateChanged({ subtitleDelay: delay });
    }, [streamStateChanged]);

    const onIncreaseSubtitlesDelay = React.useCallback(() => {
        const delay = video.state.extraSubtitlesDelay + 250;
        onExtraSubtitlesDelayChanged(delay);
    }, [video.state.extraSubtitlesDelay, onExtraSubtitlesDelayChanged]);

    const onDecreaseSubtitlesDelay = React.useCallback(() => {
        const delay = video.state.extraSubtitlesDelay - 250;
        onExtraSubtitlesDelayChanged(delay);
    }, [video.state.extraSubtitlesDelay, onExtraSubtitlesDelayChanged]);

    const onSubtitlesSizeChanged = React.useCallback((size) => {
        video.setSubtitlesSize(size);
        streamStateChanged({ subtitleSize: size });
    }, [streamStateChanged]);

    const onUpdateSubtitlesSize = React.useCallback((delta) => {
        const sizeIndex = CONSTANTS.SUBTITLES_SIZES.indexOf(video.state.subtitlesSize);
        const size = CONSTANTS.SUBTITLES_SIZES[Math.max(0, Math.min(CONSTANTS.SUBTITLES_SIZES.length - 1, sizeIndex + delta))];
        onSubtitlesSizeChanged(size);
    }, [video.state.subtitlesSize, onSubtitlesSizeChanged]);

    const onSubtitlesOffsetChanged = React.useCallback((offset) => {
        video.setSubtitlesOffset(offset);
        streamStateChanged({ subtitleOffset: offset });
    }, [streamStateChanged]);

    const onDismissNextVideoPopup = React.useCallback(() => {
        closeNextVideoPopup();
        nextVideoPopupDismissed.current = true;
    }, []);

    const onNextVideoRequested = React.useCallback(() => {
        if (player.nextVideo !== null) {
            nextVideo();

            const deepLinks = player.nextVideo.deepLinks;
            handleNextVideoNavigation(deepLinks, profile.settings.bingeWatching, false);
        }
    }, [player.nextVideo, handleNextVideoNavigation, profile.settings]);

    const onVideoClick = React.useCallback(() => {
        if (video.state.paused !== null) {
            if (video.state.paused) {
                onPlayRequestedDebounced();
            } else {
                onPauseRequestedDebounced();
            }
        }
    }, [video.state.paused]);

    const onVideoDoubleClick = React.useCallback(() => {
        onPlayRequestedDebounced.cancel();
        onPauseRequestedDebounced.cancel();
        toggleFullscreen();
    }, [toggleFullscreen]);

    // Yammbo TV: explicit fullscreen button; on Android lock to landscape like native players
    const onToggleFullscreen = React.useCallback(async () => {
        if (fullscreen) {
            try {
                window.screen.orientation.unlock();
            } catch {
                // orientation API unavailable
            }
            exitFullscreen();
        } else {
            await requestFullscreen();
            try {
                if (document.fullscreenElement && window.screen.orientation && typeof window.screen.orientation.lock === 'function') {
                    window.screen.orientation.lock('landscape').catch(() => { /* desktop browsers reject the lock */ });
                }
            } catch {
                // orientation API unavailable
            }
        }
    }, [fullscreen, requestFullscreen, exitFullscreen]);

    React.useEffect(() => {
        if (!fullscreen) {
            try {
                window.screen.orientation.unlock();
            } catch {
                // orientation API unavailable
            }
        }
    }, [fullscreen]);

    const onContainerMouseDown = React.useCallback((event) => {
        if (!event.nativeEvent.optionsMenuClosePrevented) {
            closeOptionsMenu();
        }
        if (!event.nativeEvent.subtitlesMenuClosePrevented) {
            closeSubtitlesMenu();
        }
        if (!event.nativeEvent.audioMenuClosePrevented) {
            closeAudioMenu();
        }
        if (!event.nativeEvent.speedMenuClosePrevented) {
            closeSpeedMenu();
        }
        if (!event.nativeEvent.statisticsMenuClosePrevented) {
            closeStatisticsMenu();
        }

        closeSideDrawer();
    }, []);

    const onContainerMouseMove = React.useCallback((event) => {
        setImmersed(false);
        if (!event.nativeEvent.immersePrevented) {
            setImmersedDebounced(true);
        } else {
            setImmersedDebounced.cancel();
        }
    }, []);

    const onContainerMouseLeave = React.useCallback(() => {
        setImmersedDebounced.cancel();
        setImmersed(true);
    }, []);

    const onBarMouseMove = React.useCallback((event) => {
        event.nativeEvent.immersePrevented = true;
    }, []);

    onFileDrop(CONSTANTS.SUPPORTED_LOCAL_SUBTITLES, async (filename, buffer) => {
        video.addLocalSubtitles(filename, buffer);
    });

    React.useEffect(() => {
        setError(null);
        video.unload();

        if (!yammboNoVideo && yamboWatching.ready && player.selected && player.stream?.type === 'Ready' && streamingServer.settings?.type !== 'Loading') {
            video.load({
                stream: {
                    ...player.stream.content,
                    subtitles: Array.isArray(player.selected.stream.subtitles) ?
                        player.selected.stream.subtitles.map((subtitles) => ({
                            ...subtitles,
                            label: subtitles.url
                        }))
                        :
                        []
                },
                autoplay: true,
                time: yamboWatching.startAt() * 1000,
                forceTranscoding: forceTranscoding || casting,
                maxAudioChannels: settings.surroundSound ? 32 : 2,
                hardwareDecoding: settings.hardwareDecoding,
                assSubtitlesStyling: settings.assSubtitlesStyling,
                videoMode: settings.videoMode,
                platform: platform.name,
                streamingServerURL: streamingServer.baseUrl ?
                    casting ?
                        streamingServer.baseUrl
                        :
                        streamingServer.selected.transportUrl
                    :
                    null,
                seriesInfo: player.seriesInfo,
            }, {
                chromecastTransport: services.chromecast.active ? services.chromecast.transport : null,
                shellTransport: services.shell.active ? services.shell.transport : null,
            });
        }
    }, [streamingServer.baseUrl, player.selected, player.stream, forceTranscoding, casting, yammboNoVideo, yamboWatching.ready]);
    React.useEffect(() => {
        if (video.state.stream !== null) {
            const tracks = player.subtitles.map((subtitles) => ({
                ...subtitles,
                label: subtitles.url
            }));
            video.addExtraSubtitlesTracks(tracks);
        }
    }, [player.subtitles, video.state.stream]);

    React.useEffect(() => {
        !seeking && timeChanged(video.state.time, video.state.duration, video.state.manifest?.name);
    }, [video.state.time, video.state.duration, video.state.manifest, seeking]);

    React.useEffect(() => {
        if (video.state.paused !== null) {
            pausedChanged(video.state.paused);
        }
    }, [video.state.paused]);

    React.useEffect(() => {
        videoParamsChanged(video.state.videoParams);
    }, [video.state.videoParams]);

    React.useEffect(() => {
        if (player.nextVideo !== null && !nextVideoPopupDismissed.current) {
            if (video.state.time !== null && video.state.duration !== null && video.state.time < video.state.duration && (video.state.duration - video.state.time) <= settings.nextVideoNotificationDuration) {
                openNextVideoPopup();
            } else {
                closeNextVideoPopup();
            }
        }
        if (player.nextVideo) {
            // This is a workaround for the fact that when we call onEnded nextVideo from the player is already set to null since core unloads the stream
            // we explicitly set it to a global variable so we can access it in the onEnded function
            // this is not a good solution but it works for now
            window.playerNextVideo = player.nextVideo;
        } else {
            window.playerNextVideo = null;
        }
    }, [player.nextVideo, video.state.time, video.state.duration]);

    // Auto subtitles track selection
    React.useEffect(() => {
        if (!defaultSubtitlesSelected.current) {
            if (settings.subtitlesLanguage === null) {
                video.setSubtitlesTrack(null);
                video.setExtraSubtitlesTrack(null);
                defaultSubtitlesSelected.current = true;
                return;
            }

            const savedTrackId = player.streamState?.subtitleTrack?.id;
            const subtitlesTrack = savedTrackId ?
                findTrackById(video.state.subtitlesTracks, savedTrackId) :
                findTrackByLang(video.state.subtitlesTracks, settings.subtitlesLanguage);

            const extraSubtitlesTrack = savedTrackId ?
                findTrackById(video.state.extraSubtitlesTracks, savedTrackId) :
                findTrackByLang(video.state.extraSubtitlesTracks, settings.subtitlesLanguage);

            if (subtitlesTrack && subtitlesTrack.id) {
                video.setSubtitlesTrack(subtitlesTrack.id);
                defaultSubtitlesSelected.current = true;
            } else if (extraSubtitlesTrack && extraSubtitlesTrack.id) {
                video.setExtraSubtitlesTrack(extraSubtitlesTrack.id);
                defaultSubtitlesSelected.current = true;
            }
        }
    }, [video.state.subtitlesTracks, video.state.extraSubtitlesTracks, player.streamState]);

    // Auto audio track selection
    React.useEffect(() => {
        if (!defaultAudioTrackSelected.current) {
            const savedTrackId = player.streamState?.audioTrack?.id;
            const audioTrack = savedTrackId ?
                findTrackById(video.state.audioTracks, savedTrackId) :
                findTrackByLang(video.state.audioTracks, settings.audioLanguage);

            if (audioTrack && audioTrack.id) {
                video.setAudioTrack(audioTrack.id);
                defaultAudioTrackSelected.current = true;
            }
        }
    }, [video.state.audioTracks, player.streamState]);

    // Saved subtitles settings
    React.useEffect(() => {
        if (video.state.stream !== null) {
            const delay = player.streamState?.subtitleDelay;
            if (typeof delay === 'number') {
                video.setSubtitlesDelay(delay);
            }

            const size = player.streamState?.subtitleSize;
            if (typeof size === 'number') {
                video.setSubtitlesSize(size);
            }

            const offset = player.streamState?.subtitleOffset;
            if (typeof offset === 'number') {
                video.setSubtitlesOffset(offset);
            }
        }
    }, [video.state.stream, player.streamState]);

    React.useEffect(() => {
        defaultSubtitlesSelected.current = false;
        defaultAudioTrackSelected.current = false;
        nextVideoPopupDismissed.current = false;
        // we need a timeout here to make sure that previous page unloads and the new one loads
        // avoiding race conditions and flickering
        setTimeout(() => isNavigating.current = false, 1000);
    }, [video.state.stream]);

    React.useEffect(() => {
        if ((!Array.isArray(video.state.subtitlesTracks) || video.state.subtitlesTracks.length === 0) &&
            (!Array.isArray(video.state.extraSubtitlesTracks) || video.state.extraSubtitlesTracks.length === 0)) {
            closeSubtitlesMenu();
        }
    }, [video.state.subtitlesTracks, video.state.extraSubtitlesTracks]);

    React.useEffect(() => {
        if (!Array.isArray(video.state.audioTracks) || video.state.audioTracks.length === 0) {
            closeAudioMenu();
        }
    }, [video.state.audioTracks]);

    React.useEffect(() => {
        if (video.state.playbackSpeed === null) {
            closeSpeedMenu();
        }
    }, [video.state.playbackSpeed]);

    React.useEffect(() => {
        const toastFilter = (item) => item?.dataset?.type === 'CoreEvent';
        toast.addFilter(toastFilter);
        const onCastStateChange = () => {
            setCasting(services.chromecast.active && services.chromecast.transport.getCastState() === cast.framework.CastState.CONNECTED);
        };
        const onChromecastServiceStateChange = () => {
            onCastStateChange();
            if (services.chromecast.active) {
                services.chromecast.transport.on(
                    cast.framework.CastContextEventType.CAST_STATE_CHANGED,
                    onCastStateChange
                );
            }
        };
        const onCoreEvent = ({ event }) => {
            if (event === 'PlayingOnDevice') {
                onPauseRequested();
            }
        };
        services.chromecast.on('stateChanged', onChromecastServiceStateChange);
        services.core.transport.on('CoreEvent', onCoreEvent);
        onChromecastServiceStateChange();
        return () => {
            toast.removeFilter(toastFilter);
            services.chromecast.off('stateChanged', onChromecastServiceStateChange);
            services.core.transport.off('CoreEvent', onCoreEvent);
            if (services.chromecast.active) {
                services.chromecast.transport.off(
                    cast.framework.CastContextEventType.CAST_STATE_CHANGED,
                    onCastStateChange
                );
            }
        };
    }, []);

    React.useEffect(() => {
        if (settings.pauseOnMinimize && (shell.windowClosed || shell.windowHidden)) {
            onPauseRequested();
        }
    }, [settings.pauseOnMinimize, shell.windowClosed, shell.windowHidden]);

    // Media Session PlaybackState
    React.useEffect(() => {
        if (!navigator.mediaSession) return;

        const playbackState = !video.state.paused ? 'playing' : 'paused';
        navigator.mediaSession.playbackState = playbackState;

        return () => navigator.mediaSession.playbackState = 'none';
    }, [video.state.paused]);

    // Media Session Metadata
    React.useEffect(() => {
        if (!navigator.mediaSession) return;

        const metaItem = player.metaItem && player.metaItem?.type === 'Ready' ? player.metaItem.content : null;
        const videoId = player.selected ? player.selected?.streamRequest?.path?.id : null;
        const video = metaItem ? metaItem.videos.find(({ id }) => id === videoId) : null;

        const videoInfo = video && video.season && video.episode ? ` (${video.season}x${video.episode})` : null;
        const videoTitle = video ? `${video.title}${videoInfo}` : null;
        const metaTitle = metaItem ? metaItem.name : null;
        const imageUrl = metaItem ? metaItem.logo : null;

        const title = videoTitle ?? metaTitle;
        const artist = videoTitle ? metaTitle : undefined;
        const artwork = imageUrl ? [{ src: imageUrl }] : undefined;

        if (title) {
            navigator.mediaSession.metadata = new MediaMetadata({
                title,
                artist,
                artwork,
            });
        }
    }, [player.metaItem, player.selected]);

    // Media Session Actions
    React.useEffect(() => {
        if (!navigator.mediaSession) return;

        navigator.mediaSession.setActionHandler('play', onPlayRequested);
        navigator.mediaSession.setActionHandler('pause', onPauseRequested);

        const nexVideoCallback = player.nextVideo ? onNextVideoRequested : null;
        navigator.mediaSession.setActionHandler('nexttrack', nexVideoCallback);
    }, [player.nextVideo, onPlayRequested, onPauseRequested, onNextVideoRequested]);

    onShortcut('playPause', () => {
        if (!menusOpen && !nextVideoPopupOpen && video.state.paused !== null) {
            if (video.state.paused) {
                onPlayRequested();
                setSeeking(false);
            } else {
                onPauseRequested();
            }
        }
    }, [menusOpen, nextVideoPopupOpen, video.state.paused, onPlayRequested, onPauseRequested]);

    onShortcut('seekForward', (combo) => {
        if (!menusOpen && !nextVideoPopupOpen && video.state.time !== null) {
            const seekDuration = combo === 1 ? settings.seekShortTimeDuration : settings.seekTimeDuration;
            setSeeking(true);
            onSeekRequested(video.state.time + seekDuration);
        }
    }, [menusOpen, nextVideoPopupOpen, video.state.time, onSeekRequested]);

    onShortcut('seekBackward', (combo) => {
        if (!menusOpen && !nextVideoPopupOpen && video.state.time !== null) {
            const seekDuration = combo === 1 ? settings.seekShortTimeDuration : settings.seekTimeDuration;
            setSeeking(true);
            onSeekRequested(video.state.time - seekDuration);
        }
    }, [menusOpen, nextVideoPopupOpen, video.state.time, onSeekRequested]);

    onShortcut('mute', () => {
        video.state.muted === true ? onUnmuteRequested() : onMuteRequested();
    }, [video.state.muted]);

    onShortcut('volumeUp', () => {
        if (!menusOpen && !nextVideoPopupOpen && video.state.volume !== null) {
            onVolumeChangeRequested(Math.min(video.state.volume + 5, 200));
        }
    }, [menusOpen, nextVideoPopupOpen, video.state.volume]);

    onShortcut('volumeDown', () => {
        if (!menusOpen && !nextVideoPopupOpen && video.state.volume !== null) {
            onVolumeChangeRequested(Math.min(video.state.volume - 5, 200));
        }
    }, [menusOpen, nextVideoPopupOpen, video.state.volume]);

    onShortcut('subtitlesDelay', (combo) => {
        combo === 1 ? onIncreaseSubtitlesDelay() : onDecreaseSubtitlesDelay();
    }, [onIncreaseSubtitlesDelay, onDecreaseSubtitlesDelay]);

    onShortcut('subtitlesSize', (combo) => {
        combo === 1 ? onUpdateSubtitlesSize(-1) : onUpdateSubtitlesSize(1);
    }, [onUpdateSubtitlesSize, onUpdateSubtitlesSize]);

    onShortcut('toggleSubtitles', () => {
        const savedTrack = player.streamState?.subtitleTrack;

        if (subtitlesEnabled.current) {
            video.setSubtitlesTrack(null);
            video.setExtraSubtitlesTrack(null);
        } else if (savedTrack?.id) {
            savedTrack.embedded ? video.setSubtitlesTrack(savedTrack.id) : video.setExtraSubtitlesTrack(savedTrack.id);
        }

        subtitlesEnabled.current = !subtitlesEnabled.current;
    }, [player.streamState]);

    onShortcut('subtitlesMenu', () => {
        closeMenus();
        if (video.state?.subtitlesTracks?.length > 0 || video.state?.extraSubtitlesTracks?.length > 0) {
            toggleSubtitlesMenu();
        }
    }, [video.state.subtitlesTracks, video.state.extraSubtitlesTracks, toggleSubtitlesMenu]);

    onShortcut('audioMenu', () => {
        closeMenus();
        if (video.state?.audioTracks?.length > 0) {
            toggleAudioMenu();
        }
    }, [video.state.audioTracks, toggleAudioMenu]);

    onShortcut('infoMenu', () => {
        closeMenus();
        if (player.metaItem?.type === 'Ready') {
            toggleSideDrawer();
        }
    }, [player.metaItem, toggleSideDrawer]);

    onShortcut('speedMenu', () => {
        closeMenus();
        if (video.state.playbackSpeed !== null) {
            toggleSpeedMenu();
        }
    }, [video.state.playbackSpeed, toggleSpeedMenu]);

    onShortcut('statisticsMenu', () => {
        closeMenus();
        const stream = player.selected?.stream;
        if (streamingServer?.statistics?.type !== 'Err' && typeof stream === 'string' && typeof stream === 'number') {
            toggleStatisticsMenu();
        }
    }, [player.selected, streamingServer.statistics, toggleStatisticsMenu]);

    onShortcut('exit', () => {
        closeMenus();
        !settings.escExitFullscreen && window.history.back();
    }, [settings.escExitFullscreen]);

    React.useLayoutEffect(() => {
        const onKeyUp = (event) => {
            if (event.code === 'ArrowRight' || event.code === 'ArrowLeft') {
                setSeeking(false);
            }
        };
        const onWheel = ({ deltaY }) => {
            if (menusOpen || video.state.volume === null) return;

            if (deltaY > 0) {
                onVolumeChangeRequested(Math.max(video.state.volume - 5, 0));
            } else {
                if (video.state.volume < 100) {
                    onVolumeChangeRequested(Math.min(video.state.volume + 5, 100));
                }
            }
        };
        if (routeFocused) {
            window.addEventListener('keyup', onKeyUp);
            window.addEventListener('wheel', onWheel);
        }
        return () => {
            window.removeEventListener('keyup', onKeyUp);
            window.removeEventListener('wheel', onWheel);
        };
    }, [routeFocused, menusOpen, video.state.volume]);

    React.useEffect(() => {
        video.events.on('error', onError);
        video.events.on('ended', onEnded);
        video.events.on('subtitlesTrackLoaded', onSubtitlesTrackLoaded);
        video.events.on('extraSubtitlesTrackLoaded', onExtraSubtitlesTrackLoaded);
        video.events.on('extraSubtitlesTrackAdded', onExtraSubtitlesTrackAdded);
        video.events.on('implementationChanged', onImplementationChanged);

        return () => {
            video.events.off('error', onError);
            video.events.off('ended', onEnded);
            video.events.off('subtitlesTrackLoaded', onSubtitlesTrackLoaded);
            video.events.off('extraSubtitlesTrackLoaded', onExtraSubtitlesTrackLoaded);
            video.events.off('extraSubtitlesTrackAdded', onExtraSubtitlesTrackAdded);
            video.events.off('implementationChanged', onImplementationChanged);
        };
    }, []);

    React.useLayoutEffect(() => {
        return () => {
            setImmersedDebounced.cancel();
            onPlayRequestedDebounced.cancel();
            onPauseRequestedDebounced.cancel();
        };
    }, []);

    return (
        <div className={classnames(styles['player-container'], { [styles['overlayHidden']]: overlayHidden })}
            onMouseDown={onContainerMouseDown}
            onMouseMove={onContainerMouseMove}
            onMouseOver={onContainerMouseMove}
            onMouseLeave={onContainerMouseLeave}>
            {
                yammboNoVideo && !yammboPremium && !yammboFreePlayback ?
                    <div className={classnames(styles['layer'], styles['paywall-layer'])}>
                        <div className={styles['paywall-title']}>{yammboPaywall.title}</div>
                        <div className={styles['paywall-sub']}>{yammboPaywall.sub}</div>
                        <a className={styles['paywall-button']} href={'/pricing'}>{yammboPaywall.button}</a>
                        <a className={styles['paywall-back']} href={'#'} onClick={(event) => { event.preventDefault(); window.history.back(); }}>{yammboPaywall.back}</a>
                    </div>
                    :
                    null
            }
            {
                yammboEmbedUrl ?
                    // Un iframe nuevo por url (key): su primera carga no añade
                    // entrada al historial, así que "atrás" sale del reproductor.
                    // Sin allow-popups ni allow-top-navigation: tocar el anuncio
                    // del hoster abría la web del anunciante en otra pestaña.
                    // moviemaster reproduce igual sin ellos (todos sus
                    // servidores son HLS directo, sin iframes de terceros).
                    yammboCanEmbed && yammboEmbedSrc &&
                    <iframe
                        key={`${yammboEmbedUrl}|${yammboEmbedProbeTick}`}
                        ref={yammboEmbedFrameRef}
                        className={classnames(styles['layer'], styles['embed-layer'])}
                        src={yammboEmbedSrc}
                        onLoad={yammboEmbedIsYouTube ? () => { setYammboEmbedPlaying(true); setYammboEmbedLoads((loads) => loads + 1); } : undefined}
                        sandbox={yammboEmbedIsYouTube ? 'allow-scripts allow-same-origin allow-forms allow-presentation allow-popups allow-popups-to-escape-sandbox' : 'allow-scripts allow-same-origin allow-forms allow-presentation'}
                        allowFullScreen
                        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                    />
                    :
                    !yammboLiveLocked &&
                    <Video
                        ref={video.containerRef}
                        className={styles['layer']}
                        onClick={onVideoClick}
                        onDoubleClick={onVideoDoubleClick}
                    />
            }
            {
                yammboEmbedUrl && (yammboPremium || yammboFreePlayback) && yammboEmbedBlocked ?
                    <div className={classnames(styles['layer'], styles['embed-blocked-layer'])} role="alert">
                        <div className={styles['embed-blocked-title']}>{yammboEmbedNotice.title}</div>
                        <div className={styles['embed-blocked-sub']}>{yammboEmbedNotice.sub}</div>
                        <button
                            type="button"
                            className={styles['embed-blocked-retry']}
                            onClick={(event) => {
                                event.stopPropagation();
                                setYammboEmbedProbeTick((tick) => tick + 1);
                            }}
                        >
                            {yammboEmbedNotice.retry}
                        </button>
                    </div>
                    :
                    null
            }
            {
                !video.state.loaded && !yammboNoVideo ?
                    <div className={classnames(styles['layer'], styles['background-layer'])}>
                        <img className={styles['image']} src={player?.metaItem?.content?.background} />
                    </div>
                    :
                    null
            }
            {
                (video.state.buffering || !video.state.loaded) && !error && !yammboNoVideo ?
                    <BufferingLoader
                        ref={bufferingRef}
                        className={classnames(styles['layer'], styles['buffering-layer'])}
                        logo={player?.metaItem?.content?.logo}
                    />
                    :
                    null
            }
            {
                error !== null ?
                    <Error
                        ref={errorRef}
                        className={classnames(styles['layer'], styles['error-layer'])}
                        stream={video.state.stream}
                        {...error}
                    />
                    :
                    null
            }
            {
                menusOpen ?
                    <div className={styles['layer']} />
                    :
                    null
            }
            {
                video.state.volume !== null && overlayHidden ?
                    <VolumeChangeIndicator
                        muted={video.state.muted}
                        volume={video.state.volume}
                    />
                    :
                    null
            }
            <ContextMenu on={[video.containerRef, bufferingRef, errorRef]} autoClose>
                <OptionsMenu
                    className={classnames(styles['layer'], styles['menu-layer'])}
                    stream={player?.selected?.stream}
                    playbackDevices={playbackDevices}
                    extraSubtitlesTracks={video.state.extraSubtitlesTracks}
                    selectedExtraSubtitlesTrackId={video.state.selectedExtraSubtitlesTrackId}
                />
            </ContextMenu>
            {
                // Con embed la barra va fija encima del iframe (styles: embed-nav-bar-layer):
                // sin ella, en la app instalada del iPhone no había botón para volver.
                !yammboNoVideo || (yammboEmbedUrl && (yammboPremium || yammboFreePlayback)) ?
                    <HorizontalNavBar
                        className={classnames(styles['layer'], styles['nav-bar-layer'], { [styles['embed-nav-bar-layer']]: !!yammboEmbedUrl, [styles['with-official']]: !!yamboOfficialHref && !sideDrawerOpen })}
                        title={player.title !== null ? player.title : ''}
                        backButton={true}
                        fullscreenButton={!yammboEmbedUrl}
                        onMouseMove={onBarMouseMove}
                        onMouseOver={onBarMouseMove}
                    />
                    :
                    null
            }
            {
                // El panel de capítulos tiene su botón de cerrar en esa misma esquina.
                yamboOfficialHref && !sideDrawerOpen ?
                    <a
                        className={styles['official-button']}
                        href={yamboOfficialHref}
                        onClick={(event) => {
                            event.preventDefault();
                            window.location.replace(yamboOfficialHref);
                        }}
                    >
                        {useYamboOfficial.yamboOfficialText(i18n && i18n.language).short}
                    </a>
                    :
                    null
            }
            {
                player.metaItem?.type === 'Ready' ?
                    <SideDrawerButton
                        className={classnames(styles['layer'], styles['side-drawer-button-layer'])}
                        onClick={toggleSideDrawer}
                    />
                    :
                    null
            }
            {
                !yammboNoVideo ?
                    <ControlBar
                        className={classnames(styles['layer'], styles['control-bar-layer'])}
                        paused={video.state.paused}
                time={video.state.time}
                duration={video.state.duration}
                buffered={video.state.buffered}
                volume={video.state.volume}
                muted={video.state.muted}
                playbackSpeed={video.state.playbackSpeed}
                subtitlesTracks={video.state.subtitlesTracks.concat(video.state.extraSubtitlesTracks)}
                audioTracks={video.state.audioTracks}
                metaItem={player.metaItem}
                nextVideo={player.nextVideo}
                stream={player.selected !== null ? player.selected.stream : null}
                statistics={statistics}
                fullscreen={fullscreen}
                onToggleFullscreen={onToggleFullscreen}
                onPlayRequested={onPlayRequested}
                onPauseRequested={onPauseRequested}
                onNextVideoRequested={onNextVideoRequested}
                onMuteRequested={onMuteRequested}
                onUnmuteRequested={onUnmuteRequested}
                onVolumeChangeRequested={onVolumeChangeRequested}
                onSeekRequested={onSeekRequested}
                onToggleOptionsMenu={toggleOptionsMenu}
                onToggleSubtitlesMenu={toggleSubtitlesMenu}
                onToggleAudioMenu={toggleAudioMenu}
                onToggleSpeedMenu={toggleSpeedMenu}
                onToggleStatisticsMenu={toggleStatisticsMenu}
                onToggleSideDrawer={toggleSideDrawer}
                        onMouseMove={onBarMouseMove}
                        onMouseOver={onBarMouseMove}
                        onTouchEnd={onContainerMouseLeave}
                    />
                    :
                    null
            }
            {
                !yammboNoVideo ?
                    <Indicator
                        className={classnames(styles['layer'], styles['indicator-layer'])}
                        videoState={video.state}
                        disabled={subtitlesMenuOpen}
                    />
                    :
                    null
            }
            {
                nextVideoPopupOpen ?
                    <NextVideoPopup
                        className={classnames(styles['layer'], styles['menu-layer'])}
                        metaItem={player.metaItem !== null && player.metaItem.type === 'Ready' ? player.metaItem.content : null}
                        nextVideo={player.nextVideo}
                        onDismiss={onDismissNextVideoPopup}
                        onNextVideoRequested={onNextVideoRequested}
                    />
                    :
                    null
            }
            {
                statisticsMenuOpen ?
                    <StatisticsMenu
                        className={classnames(styles['layer'], styles['menu-layer'])}
                        {...statistics}
                    />
                    :
                    null
            }
            <Transition when={sideDrawerOpen && sideDrawerMetaItemRef.current !== null} name={'slide-left'}>
                <SideDrawer
                    className={classnames(styles['layer'], styles['side-drawer-layer'])}
                    metaItem={sideDrawerMetaItemRef.current}
                    seriesInfo={player.seriesInfo}
                    closeSideDrawer={closeSideDrawer}
                    selected={player.selected?.streamRequest?.path.id}
                />
            </Transition>
            {
                subtitlesMenuOpen ?
                    <SubtitlesMenu
                        className={classnames(styles['layer'], styles['menu-layer'])}
                        subtitlesTracks={video.state.subtitlesTracks}
                        selectedSubtitlesTrackId={video.state.selectedSubtitlesTrackId}
                        subtitlesOffset={video.state.subtitlesOffset}
                        subtitlesSize={video.state.subtitlesSize}
                        extraSubtitlesTracks={video.state.extraSubtitlesTracks}
                        selectedExtraSubtitlesTrackId={video.state.selectedExtraSubtitlesTrackId}
                        extraSubtitlesOffset={video.state.extraSubtitlesOffset}
                        extraSubtitlesDelay={video.state.extraSubtitlesDelay}
                        extraSubtitlesSize={video.state.extraSubtitlesSize}
                        onSubtitlesTrackSelected={onSubtitlesTrackSelected}
                        onExtraSubtitlesTrackSelected={onExtraSubtitlesTrackSelected}
                        onSubtitlesOffsetChanged={onSubtitlesOffsetChanged}
                        onSubtitlesSizeChanged={onSubtitlesSizeChanged}
                        onExtraSubtitlesOffsetChanged={onSubtitlesOffsetChanged}
                        onExtraSubtitlesDelayChanged={onExtraSubtitlesDelayChanged}
                        onExtraSubtitlesSizeChanged={onSubtitlesSizeChanged}
                    />
                    :
                    null
            }
            {
                audioMenuOpen ?
                    <AudioMenu
                        className={classnames(styles['layer'], styles['menu-layer'])}
                        audioTracks={video.state.audioTracks}
                        selectedAudioTrackId={video.state.selectedAudioTrackId}
                        onAudioTrackSelected={onAudioTrackSelected}
                    />
                    :
                    null
            }
            {
                speedMenuOpen ?
                    <SpeedMenu
                        className={classnames(styles['layer'], styles['menu-layer'])}
                        playbackSpeed={video.state.playbackSpeed}
                        onPlaybackSpeedChanged={onPlaybackSpeedChanged}
                    />
                    :
                    null
            }
            {
                optionsMenuOpen ?
                    <OptionsMenu
                        className={classnames(styles['layer'], styles['menu-layer'])}
                        stream={player.selected.stream}
                        playbackDevices={playbackDevices}
                        extraSubtitlesTracks={video.state.extraSubtitlesTracks}
                        selectedExtraSubtitlesTrackId={video.state.selectedExtraSubtitlesTrackId}
                    />
                    :
                    null
            }
        </div>
    );
};

Player.propTypes = {
    urlParams: PropTypes.shape({
        stream: PropTypes.string,
        streamTransportUrl: PropTypes.string,
        metaTransportUrl: PropTypes.string,
        type: PropTypes.string,
        id: PropTypes.string,
        videoId: PropTypes.string
    }),
    queryParams: PropTypes.instanceOf(URLSearchParams)
};

const PlayerFallback = () => (
    <div className={classnames(styles['player-container'])} />
);

module.exports = withCoreSuspender(Player, PlayerFallback);
