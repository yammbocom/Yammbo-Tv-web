import React, { useEffect, useMemo, useRef } from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { usePlatform } from 'stremio/common';
import { useServices } from 'stremio/services';
import { Button } from 'stremio/components';
import { SECTIONS } from '../constants';
import styles from './Menu.less';

type Props = {
    selected: string,
    streamingServer: StreamingServer,
    onSelect: (event: React.MouseEvent<HTMLDivElement>) => void,
};

const Menu = ({ selected, streamingServer, onSelect }: Props) => {
    const { t } = useTranslation();
    const { shell } = useServices();

    const platform = usePlatform();
    const itemsRef = useRef<HTMLDivElement>(null);

    // Yammbo: en móvil no se pinta la sección de atajos de teclado.
    const items = useMemo(() => ([
        { id: SECTIONS.GENERAL, label: 'SETTINGS_NAV_GENERAL' },
        { id: SECTIONS.INTERFACE, label: 'INTERFACE' },
        { id: SECTIONS.PLAYER, label: 'SETTINGS_NAV_PLAYER' },
        ...(platform.isMobile ? [] : [{ id: SECTIONS.SHORTCUTS, label: 'SETTINGS_NAV_SHORTCUTS' }]),
    ]), [platform.isMobile]);

    // Yammbo: en pantallas estrechas el menú es una fila deslizable; la pestaña
    // activa se centra moviendo solo la fila (scrollIntoView movería la página).
    useEffect(() => {
        const container = itemsRef.current;
        const item = container?.querySelector<HTMLElement>(`[data-section="${selected}"]`);
        if (!container || !item || container.scrollWidth <= container.clientWidth) {
            return;
        }

        const offset = item.getBoundingClientRect().left - container.getBoundingClientRect().left;
        container.scrollTo({
            left: container.scrollLeft + offset - (container.clientWidth - item.offsetWidth) / 2,
            behavior: 'smooth'
        });
    }, [selected]);

    const settings = useMemo(() => (
        streamingServer?.settings?.type === 'Ready' ?
            streamingServer.settings.content as StreamingServerSettings : null
    ), [streamingServer?.settings]);

    return (
        <div className={styles['menu']}>
            <div className={styles['title']}>
                { t('SETTINGS') }
            </div>
            <div ref={itemsRef} className={styles['items']}>
                {
                    items.map(({ id, label }) => (
                        <Button
                            key={id}
                            className={classNames(styles['button'], { [styles['selected']]: selected === id })}
                            title={t(label)}
                            aria-current={selected === id ? 'true' : undefined}
                            data-section={id}
                            onClick={onSelect}
                        >
                            { t(label) }
                        </Button>
                    ))
                }
            </div>

            <div className={styles['spacing']} />
            <div className={styles['version-info-label']} title={process.env.VERSION}>
                {t('SETTINGS_APP_VERSION')}: {process.env.VERSION}
            </div>
            {
                settings?.serverVersion &&
                    <div className={styles['version-info-label']} title={settings.serverVersion}>
                        {t('SETTINGS_SERVER_VERSION')}: {settings.serverVersion}
                    </div>
            }
            {
                typeof shell?.transport?.props?.shellVersion === 'string' &&
                    <div className={styles['version-info-label']} title={shell.transport.props.shellVersion}>
                        {t('SETTINGS_SHELL_VERSION')}: {shell.transport.props.shellVersion}
                    </div>
            }
        </div>
    );
};

export default Menu;
