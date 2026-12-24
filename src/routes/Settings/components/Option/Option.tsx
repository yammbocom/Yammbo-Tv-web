import React, { Children, cloneElement, isValidElement } from 'react';
import classNames from 'classnames';
import { t } from 'i18next';
import styles from './Option.less';
import Icon from '@stremio/stremio-icons/react';
import { Toggle } from 'stremio/components';

type Props = {
    className?: string,
    icon?: string,
    label: string,
    children: React.ReactNode,
};

const Option = ({ className, icon, label, children }: Props) => {
    return (
        <div className={classNames(className, styles['option'])} role={'group'} aria-label={t(label)}>
            <div className={styles['heading']}>
                {
                    icon &&
                        <Icon
                            className={styles['icon']}
                            name={icon}
                        />
                }
                <div className={styles['label']}>
                    {t(label)}
                </div>
            </div>
            <div className={styles['content']}>
                {
                    // El interruptor no lleva texto: su nombre es el de la opción.
                    Children.map(children, (child) => (
                        isValidElement<{ 'aria-label'?: string }>(child) && child.type === Toggle ?
                            cloneElement(child, { 'aria-label': t(label) })
                            :
                            child
                    ))
                }
            </div>
        </div>
    );
};

export default Option;
