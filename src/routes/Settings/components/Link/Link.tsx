import React from 'react';
import classNames from 'classnames';
import Icon from '@stremio/stremio-icons/react';
import { Button } from 'stremio/components';
import styles from './Link.less';

type Props = {
    label: string,
    href?: string,
    target?: string,
    danger?: boolean,
    onClick?: () => void,
};

const Link = ({ label, href, target, danger, onClick }: Props) => {
    return (
        <Button className={classNames(styles['link'], { [styles['danger']]: danger })} title={label} target={target ?? '_blank'} href={href} onClick={onClick}>
            <div className={styles['label']}>{ label }</div>
            <Icon className={styles['chevron']} name={'chevron-forward'} />
        </Button>
    );
};

export default Link;
