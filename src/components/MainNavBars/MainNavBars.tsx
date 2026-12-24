// Copyright (C) 2017-2023 Smart code 203358507

import React, { memo } from 'react';
import classnames from 'classnames';
import { VerticalNavBar, HorizontalNavBar } from 'stremio/components/NavBar';
import { HomeIcon, TvIcon, MicIcon, SearchIcon, AccountIcon } from 'stremio/components/NavBar/VerticalNavBar/NavTabButton/yamboTabIcons';
import styles from './MainNavBars.less';

// Yammbo Tv: cinco pestañas, como la app de Android. Descubrir, Biblioteca,
// Complementos y Ajustes salen de la barra y se llegan desde "Mi cuenta".
const TABS = [
    { id: 'board', label: 'YAMBO_TAB_HOME', svg: <HomeIcon />, href: '#/' },
    { id: 'livetv', label: 'YAMBO_TAB_TV', svg: <TvIcon />, href: '#/tv' },
    { id: 'podcasts', label: 'YAMBO_TAB_PODCASTS', svg: <MicIcon />, href: '#/podcasts' },
    { id: 'search', label: 'YAMBO_TAB_SEARCH', svg: <SearchIcon />, href: '#/search' },
    { id: 'account', label: 'YAMBO_TAB_ACCOUNT', svg: <AccountIcon />, href: '#/account' },
];

// Yammbo Tv: las secciones que ya no tienen pestaña propia iluminan "Mi cuenta";
// Descubrir ilumina "Inicio", de donde se llega con "Ver todo".
const ROUTE_TAB: Record<string, string> = {
    library: 'account',
    discover: 'board',
    addons: 'account',
    settings: 'account',
};

type Props = {
    className: string,
    route?: string,
    query?: string,
    children?: React.ReactNode,
};

const MainNavBars = memo(({ className, route, query, children }: Props) => {
    return (
        <div className={classnames(className, styles['main-nav-bars-container'])}>
            <HorizontalNavBar
                className={styles['horizontal-nav-bar']}
                route={route}
                query={query}
                backButton={false}
                searchBar={true}
                fullscreenButton={true}
                navMenu={true}
            />
            <VerticalNavBar
                className={styles['vertical-nav-bar']}
                selected={route && ROUTE_TAB[route] ? ROUTE_TAB[route] : route}
                tabs={TABS}
            />
            <div className={styles['nav-content-container']}>{children}</div>
        </div>
    );
});

export default MainNavBars;

