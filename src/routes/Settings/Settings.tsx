// Copyright (C) 2017-2023 Smart code 203358507

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import classnames from 'classnames';
import throttle from 'lodash.throttle';
import { useRouteFocused } from 'stremio-router';
import { usePlatform, useProfile, useStreamingServer, withCoreSuspender } from 'stremio/common';
import { MainNavBars } from 'stremio/components';
import { SECTIONS } from './constants';
import Menu from './Menu';
import General from './General';
import Interface from './Interface';
import Player from './Player';
import Shortcuts from './Shortcuts';
import Info from './Info';
import styles from './Settings.less';

const Settings = () => {
    const { routeFocused } = useRouteFocused();
    const profile = useProfile();
    const platform = usePlatform();
    const streamingServer = useStreamingServer();

    const sectionsContainerRef = useRef<HTMLDivElement>(null);
    const generalSectionRef = useRef<HTMLDivElement>(null);
    const interfaceSectionRef = useRef<HTMLDivElement>(null);
    const playerSectionRef = useRef<HTMLDivElement>(null);
    const shortcutsSectionRef = useRef<HTMLDivElement>(null);

    const sections = useMemo(() => ([
        { ref: generalSectionRef, id: SECTIONS.GENERAL },
        { ref: interfaceSectionRef, id: SECTIONS.INTERFACE },
        { ref: playerSectionRef, id: SECTIONS.PLAYER },
        // Yammbo: sin sección Streaming (el servidor local no se muestra al usuario).
        { ref: shortcutsSectionRef, id: SECTIONS.SHORTCUTS },
    ]), []);

    const [selectedSectionId, setSelectedSectionId] = useState(SECTIONS.GENERAL);

    // Yammbo: mientras dura el desplazamiento que lanza el menú manda la opción
    // pulsada; sin esto la selección va saltando por las secciones intermedias.
    const menuScrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const holdSelection = useCallback((delay: number) => {
        menuScrollTimeoutRef.current !== null && clearTimeout(menuScrollTimeoutRef.current);
        menuScrollTimeoutRef.current = setTimeout(() => {
            menuScrollTimeoutRef.current = null;
        }, delay);
    }, []);

    const updateSelectedSectionId = useCallback(() => {
        const container = sectionsContainerRef.current;
        if (!container || menuScrollTimeoutRef.current !== null) {
            return;
        }

        const rendered = sections.filter((section) => section.ref.current !== null);
        const { top, height } = container.getBoundingClientRect();
        const reached = rendered.filter((section) => {
            return section.ref.current!.getBoundingClientRect().top - top < height * 0.3;
        });
        // Al final del todo gana la última: puede ser demasiado corta para llegar arriba.
        const atEnd = container.scrollTop > 0 && container.scrollTop + container.clientHeight >= container.scrollHeight - 2;
        const current = atEnd ? rendered[rendered.length - 1] : reached[reached.length - 1];
        current && setSelectedSectionId(current.id);
    }, []);

    const onMenuSelect = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
        const section = sections.find((section) => {
            return section.id === event.currentTarget.dataset.section;
        });

        const container = sectionsContainerRef.current;
        if (!section || !section.ref.current || !container) {
            return;
        }

        holdSelection(500);
        setSelectedSectionId(section.id);
        container.scrollTo({
            top: container.scrollTop + section.ref.current.getBoundingClientRect().top - container.getBoundingClientRect().top,
            behavior: 'smooth'
        });
    }, []);

    const updateOnScroll = useMemo(() => throttle(updateSelectedSectionId, 50), []);
    const onContainerScroll = useCallback(() => {
        menuScrollTimeoutRef.current !== null && holdSelection(150);
        updateOnScroll();
    }, []);

    useEffect(() => () => {
        updateOnScroll.cancel();
        menuScrollTimeoutRef.current !== null && clearTimeout(menuScrollTimeoutRef.current);
    }, []);

    useLayoutEffect(() => {
        if (routeFocused) {
            updateSelectedSectionId();
        }
    }, [routeFocused]);

    return (
        <MainNavBars className={styles['settings-container']} route={'settings'}>
            <div className={classnames(styles['settings-content'], 'animation-fade-in')}>
                <Menu
                    selected={selectedSectionId}
                    streamingServer={streamingServer}
                    onSelect={onMenuSelect}
                />

                <div ref={sectionsContainerRef} className={styles['sections-container']} onScroll={onContainerScroll}>
                    <General
                        ref={generalSectionRef}
                        profile={profile}
                    />
                    <Interface
                        ref={interfaceSectionRef}
                        profile={profile}
                    />
                    <Player
                        ref={playerSectionRef}
                        profile={profile}
                    />
                    {
                        !platform.isMobile && <Shortcuts ref={shortcutsSectionRef} />
                    }
                    <Info streamingServer={streamingServer} />
                </div>
            </div>
        </MainNavBars>
    );
};

const SettingsFallback = () => (
    <MainNavBars className={styles['settings-container']} route={'settings'} />
);

export default withCoreSuspender(Settings, SettingsFallback);
