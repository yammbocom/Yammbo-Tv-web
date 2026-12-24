import React, { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from '@stremio/stremio-icons/react';
import { Button } from 'stremio/components';
import { useServices } from 'stremio/services';
import { Card, Link } from '../../components';
import styles from './User.less';

type Props = {
    profile: Profile,
};

// Yammbo TV: user autenticado en Laravel/Wave inyectado via window.YAMBO_USER.
const getYamboUser = (): { email?: string; name?: string; avatar?: string } | null => {
    if (typeof window === 'undefined') return null;
    return (window as any).YAMBO_USER || null;
};

const User = ({ profile }: Props) => {
    const { t } = useTranslation();
    const { core } = useServices();
    const yamboUser = getYamboUser();
    const displayName = yamboUser
        ? (yamboUser.name || yamboUser.email || '')
        : (profile.auth === null ? t('ANONYMOUS_USER') : profile.auth.user.email);

    const email = yamboUser ? yamboUser.email : null;
    const initial = (yamboUser || profile.auth !== null) ? displayName.trim().charAt(0).toUpperCase() : '';

    const avatarUrl = yamboUser ? yamboUser.avatar : profile.auth?.user.avatar;
    const avatar = typeof avatarUrl === 'string' && /^(https?:)?\/\//.test(avatarUrl) ? avatarUrl : null;
    const [avatarFailed, setAvatarFailed] = useState(false);
    const onAvatarError = useCallback(() => setAvatarFailed(true), []);

    const onLogout = useCallback(() => {
        core.transport.dispatch({
            action: 'Ctx',
            args: {
                action: 'Logout'
            }
        });
    }, []);

    const info = (
        <>
            <div className={styles['avatar']}>
                {
                    avatar && !avatarFailed ?
                        <img className={styles['avatar-image']} src={avatar} alt={''} onError={onAvatarError} />
                        :
                        initial ?
                            <span className={styles['avatar-initial']}>{initial}</span>
                            :
                            <Icon className={styles['avatar-person']} name={'person-outline'} />
                }
            </div>
            <div className={styles['details']}>
                <div className={styles['name']}>{displayName}</div>
                {
                    email && email !== displayName &&
                        <div className={styles['email']}>{email}</div>
                }
            </div>
        </>
    );

    return (
        <Card>
            {
                yamboUser ?
                    <Button className={styles['user']} title={t('YAMBO_TAB_ACCOUNT')} href={'#/account'}>
                        {info}
                        <Icon className={styles['chevron']} name={'chevron-forward'} />
                    </Button>
                    :
                    <div className={styles['user']}>{info}</div>
            }
            {
                yamboUser ?
                    <Link
                        label={t('LOG_OUT')}
                        href={'/logout'}
                        target={'_self'}
                        danger={true}
                    />
                    :
                    profile.auth !== null ?
                        <Link
                            label={t('LOG_OUT')}
                            onClick={onLogout}
                            danger={true}
                        />
                        :
                        <Link
                            label={`${t('LOG_IN')} / ${t('SIGN_UP')}`}
                            href={'/login'}
                            target={'_self'}
                        />
            }
        </Card>
    );
};

export default User;
