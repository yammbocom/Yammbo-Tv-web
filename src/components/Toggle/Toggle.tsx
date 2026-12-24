// Copyright (C) 2017-2023 Smart code 203358507

import React, { forwardRef, useCallback } from 'react';
import classnames from 'classnames';
import { Button } from 'stremio/components';
import styles from './Toggle.less';

type Props = {
    className?: string,
    checked: boolean,
    disabled?: boolean,
    tabIndex?: number,
    children?: React.ReactNode,
    'aria-label'?: string,
    onKeyDown?: (event: React.KeyboardEvent) => void,
};

const Toggle = forwardRef(({ className, checked, children, ...props }: Props, ref) => {
    const onKeyDown = useCallback((event: React.KeyboardEvent) => {
        props.onKeyDown?.(event);

        // Button solo atiende a Enter; un interruptor también se cambia con Espacio.
        if (event.key === ' ') {
            event.preventDefault();
            (event.currentTarget as HTMLElement).click();
        }
    }, [props.onKeyDown]);

    return (
        <Button role={'switch'} aria-checked={checked} aria-disabled={props.disabled} {...props} onKeyDown={onKeyDown} ref={ref} className={classnames(className, styles['toggle-container'], { 'checked': checked })}>
            <div className={styles['toggle']} />
            {children}
        </Button>
    );
});

Toggle.displayName = 'Toggle';

export default Toggle;
