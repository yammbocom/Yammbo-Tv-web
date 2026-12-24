import React from 'react';
import classNames from 'classnames';
import styles from './Card.less';

type Props = {
    className?: string,
    children: React.ReactNode,
};

// Yammbo: tarjeta de filas, la misma de "Mi cuenta".
const Card = ({ className, children }: Props) => {
    return (
        <div className={classNames(className, styles['card'])}>
            {children}
        </div>
    );
};

export default Card;
