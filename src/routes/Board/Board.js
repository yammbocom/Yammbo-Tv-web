// Copyright (C) 2017-2023 Smart code 203358507

const React = require('react');
const classnames = require('classnames');
const debounce = require('lodash.debounce');
const useTranslate = require('stremio/common/useTranslate');
const yamboIsIOS = require('stremio/common/yamboIsIOS');
const { useStreamingServer, withCoreSuspender, getVisibleChildrenRange, useProfile } = require('stremio/common');
const { MainNavBars, MetaItem, MetaRow } = require('stremio/components');
const useBoard = require('./useBoard');
const BoardHome = require('./BoardHome');
const { HOME_URL, useJson } = require('./homeApi');
const styles = require('./styles');
const { default: StreamingServerWarning } = require('./StreamingServerWarning');

const THRESHOLD = 5;
const { YAMBO_EXTRAS_ID, YAMBO_MANAGED_IDS } = require('stremio/common/yamboAddons');
// BoardHome es un solo hijo del contenedor, por delante de los catálogos.
const CATALOGS_OFFSET = 1;

const Board = () => {
    const t = useTranslate();
    const streamingServer = useStreamingServer();
    const [board, loadBoardRows] = useBoard();
    const profile = useProfile();
    const home = useJson(HOME_URL);
    const scrollContainerRef = React.useRef();
    // Yammbo TV: el inicio son las filas de BoardHome. Las de nuestros complementos
    // no se pintan aquí (siguen en Buscar y Explorar), salvo las propias si
    // BoardHome no carga. El rango visible se cuenta en filas pintadas y hay que
    // traducirlo a índices de catálogo.
    const isShown = React.useCallback((catalog) => {
        const id = catalog.addon?.manifest?.id;
        return !YAMBO_MANAGED_IDS.includes(id) || (id === YAMBO_EXTRAS_ID && home.failed);
    }, [home.failed]);
    const shownIndexes = React.useMemo(() => {
        return board.catalogs.reduce((indexes, catalog, index) => {
            if (isShown(catalog)) {
                indexes.push(index);
            }
            return indexes;
        }, []);
    }, [board.catalogs, isShown]);
    const showStreamingServerWarning = React.useMemo(() => {
        // Yammbo: abierta desde la pantalla de inicio del iPhone el aviso no sale;
        // sin esto se quedaba reservado su hueco.
        if (yamboIsIOS() && (window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches)) {
            return false;
        }

        return streamingServer.settings !== null && streamingServer.settings.type === 'Err' && (
            isNaN(profile.settings.streamingServerWarningDismissed.getTime()) ||
            profile.settings.streamingServerWarningDismissed.getTime() < Date.now());
    }, [profile.settings, streamingServer.settings]);
    const onVisibleRangeChange = React.useCallback(() => {
        const range = getVisibleChildrenRange(scrollContainerRef.current);
        if (range === null) {
            return;
        }

        const start = Math.max(0, range.start - CATALOGS_OFFSET - THRESHOLD);
        const end = range.end - CATALOGS_OFFSET + THRESHOLD;
        if (end < start || shownIndexes.length === 0) {
            return;
        }

        loadBoardRows({
            start: shownIndexes[Math.min(start, shownIndexes.length - 1)],
            end: shownIndexes[Math.min(end, shownIndexes.length - 1)]
        });
    }, [shownIndexes]);
    const onScroll = React.useCallback(debounce(onVisibleRangeChange, 250), [onVisibleRangeChange]);
    React.useLayoutEffect(() => {
        onVisibleRangeChange();
    }, [board.catalogs, onVisibleRangeChange]);
    return (
        <div className={styles['board-container']}>
            {/* Yammbo Tv: no EventModal. It pulls Stremio promos (e.g. "install the
                Christmas addon") from api.strem.io; our users never need them. */}
            <MainNavBars className={styles['board-content-container']} route={'board'}>
                <div ref={scrollContainerRef} className={classnames(styles['board-content'], { [styles['with-warning']]: showStreamingServerWarning })} onScroll={onScroll}>
                    <BoardHome rowClassName={styles['board-row']} home={home} />
                    {board.catalogs.map((catalog, index) => {
                        if (!isShown(catalog)) {
                            return null;
                        }
                        switch (catalog.content?.type) {
                            case 'Ready': {
                                return (
                                    <MetaRow
                                        key={index}
                                        className={classnames(styles['board-row'], styles[`board-row-${catalog.content.content[0].posterShape}`], 'animation-fade-in')}
                                        catalog={catalog}
                                        itemComponent={MetaItem}
                                        scrollable={true}
                                    />
                                );
                            }
                            case 'Err': {
                                if (catalog.content.content !== 'EmptyContent') {
                                    return (
                                        <MetaRow
                                            key={index}
                                            className={classnames(styles['board-row'], 'animation-fade-in')}
                                            catalog={catalog}
                                            message={catalog.content.content}
                                        />
                                    );
                                }
                                return null;
                            }
                            default: {
                                return (
                                    <MetaRow.Placeholder
                                        key={index}
                                        className={classnames(styles['board-row'], styles['board-row-poster'], 'animation-fade-in')}
                                        catalog={catalog}
                                        title={t.catalogTitle(catalog)}
                                        scrollable={true}
                                    />
                                );
                            }
                        }
                    })}
                </div>
            </MainNavBars>
            {
                showStreamingServerWarning ?
                    <StreamingServerWarning className={styles['board-warning-container']} />
                    :
                    null
            }
        </div>
    );
};

const BoardFallback = () => (
    <div className={styles['board-container']}>
        <MainNavBars className={styles['board-content-container']} route={'board'} />
    </div>
);

module.exports = withCoreSuspender(Board, BoardFallback);
