// Yammbo Tv: sección "Mi cuenta" (#/account), la última pestaña de la barra.
//
// Reúne lo que salió de la barra (Biblioteca, Descubrir, Complementos y
// Ajustes) más cuenta, suscripción, instalación y enlaces legales. Los datos
// de la persona vienen de window.YAMBO_USER (useYamboUser), no del core.

const React = require('react');
const classnames = require('classnames');
const { useTranslation } = require('react-i18next');
const { default: Icon } = require('@stremio/stremio-icons/react');
const { MainNavBars } = require('stremio/components');
const { useYamboUser } = require('stremio/common');
const usePWA = require('stremio/common/usePWA');
const useInstallPrompt = require('stremio/common/useInstallPrompt');
const yamboIsIOS = require('stremio/common/yamboIsIOS');
const styles = require('./styles');

const T = {
    es: { title: 'Mi cuenta', premium: 'Premium activo', free: 'Sin plan Premium', getPremium: 'Hazte Premium', login: 'Iniciar sesión', guest: 'No has iniciado sesión', library: 'Biblioteca', discover: 'Descubrir', addons: 'Complementos', settings: 'Ajustes', subscription: 'Mi suscripción', install: 'Instalar la app', help: 'Ayuda', terms: 'Términos', privacy: 'Privacidad', logout: 'Cerrar sesión' },
    en: { title: 'My account', premium: 'Premium active', free: 'No Premium plan', getPremium: 'Go Premium', login: 'Log in', guest: 'You are not logged in', library: 'Library', discover: 'Discover', addons: 'Add-ons', settings: 'Settings', subscription: 'My subscription', install: 'Install the app', help: 'Help', terms: 'Terms', privacy: 'Privacy', logout: 'Log out' },
    pt: { title: 'Minha conta', premium: 'Premium ativo', free: 'Sem plano Premium', getPremium: 'Seja Premium', login: 'Entrar', guest: 'Você não entrou', library: 'Biblioteca', discover: 'Descobrir', addons: 'Complementos', settings: 'Configurações', subscription: 'Minha assinatura', install: 'Instalar o app', help: 'Ajuda', terms: 'Termos', privacy: 'Privacidade', logout: 'Sair' },
    fr: { title: 'Mon compte', premium: 'Premium actif', free: 'Pas de forfait Premium', getPremium: 'Passer Premium', login: 'Se connecter', guest: 'Vous n\'êtes pas connecté', library: 'Bibliothèque', discover: 'Découvrir', addons: 'Modules', settings: 'Paramètres', subscription: 'Mon abonnement', install: 'Installer l\'app', help: 'Aide', terms: 'Conditions', privacy: 'Confidentialité', logout: 'Se déconnecter' },
};

const Row = ({ icon, label, href, onClick, className }) => {
    const content = (
        <React.Fragment>
            <span className={styles['row-icon']}>
                {icon ? <Icon className={styles['row-icon-svg']} name={icon} /> : null}
            </span>
            <span className={styles['row-label']}>{label}</span>
            <Icon className={styles['row-chevron']} name={'chevron-forward'} />
        </React.Fragment>
    );
    return href ?
        <a className={classnames(styles['row'], className)} href={href}>{content}</a>
        :
        <button type={'button'} className={classnames(styles['row'], className)} onClick={onClick}>{content}</button>;
};

const Account = () => {
    const { i18n } = useTranslation();
    const text = T[String(i18n.language || 'es').split('-')[0].toLowerCase()] || T.en;
    const yamboUser = useYamboUser();
    const premium = !!(yamboUser && yamboUser.subscription_active);
    const { canInstall, promptInstall } = useInstallPrompt();
    const [isIOSPWA] = usePWA();
    // Ya instalada en iPhone/iPad, la guía no aporta nada: /install (igual que NavMenu).
    const installHref = yamboIsIOS() && !isIOSPWA ? 'https://tv.yammbo.com/install/ios' : 'https://tv.yammbo.com/install';
    const name = yamboUser ? String(yamboUser.name || yamboUser.email || '').trim() : '';
    const initial = name.length > 0 ? Array.from(name)[0].toUpperCase() : null;
    const avatar = yamboUser && typeof yamboUser.avatar === 'string' && /^(https?:)?\/\//.test(yamboUser.avatar) ? yamboUser.avatar : null;
    return (
        <MainNavBars className={styles['account-container']} route={'account'}>
            <div className={styles['account-content']}>
                <h1 className={styles['title']}>{text.title}</h1>
                <div className={styles['profile-card']}>
                    <div className={styles['avatar']}>
                        {
                            avatar ?
                                <img className={styles['avatar-image']} src={avatar} alt={' '} />
                                :
                                initial ?
                                    <span className={styles['avatar-initial']}>{initial}</span>
                                    :
                                    <Icon className={styles['avatar-person']} name={'person-outline'} />
                        }
                    </div>
                    <div className={styles['profile-details']}>
                        <div className={styles['profile-name']}>{yamboUser ? (yamboUser.name || yamboUser.email) : text.guest}</div>
                        {
                            yamboUser && yamboUser.name && yamboUser.email ?
                                <div className={styles['profile-email']}>{yamboUser.email}</div>
                                :
                                null
                        }
                        {
                            yamboUser ?
                                premium ?
                                    <div className={classnames(styles['plan'], styles['premium'])}>{text.premium}</div>
                                    :
                                    <div className={styles['plan']}>{text.free}</div>
                                :
                                null
                        }
                    </div>
                    {
                        yamboUser ?
                            premium ?
                                null
                                :
                                <a className={styles['cta']} href={'https://tv.yammbo.com/pricing'}>{text.getPremium}</a>
                            :
                            <a className={styles['cta']} href={'/auth/login'}>{text.login}</a>
                    }
                </div>
                <div className={styles['list']}>
                    <Row icon={'library-outline'} label={text.library} href={'#/library'} />
                    <Row icon={'discover-outline'} label={text.discover} href={'#/discover'} />
                    <Row icon={'addons-outline'} label={text.addons} href={'#/addons'} />
                    <Row icon={'settings-outline'} label={text.settings} href={'#/settings'} />
                </div>
                <div className={styles['list']}>
                    {
                        yamboUser ?
                            <Row icon={'star-outline'} label={text.subscription} href={'/mi-suscripcion'} />
                            :
                            null
                    }
                    {
                        yamboUser ?
                            canInstall ?
                                <Row icon={'download'} label={text.install} onClick={promptInstall} />
                                :
                                <Row icon={'download'} label={text.install} href={installHref} />
                            :
                            null
                    }
                    <Row icon={'help'} label={text.help} href={'/help'} />
                    <Row icon={'about'} label={text.terms} href={'/terms'} />
                    <Row icon={'eye-off'} label={text.privacy} href={'/privacy'} />
                    {
                        yamboUser ?
                            <Row icon={'exit'} label={text.logout} href={'/logout'} className={styles['danger']} />
                            :
                            null
                    }
                </div>
            </div>
        </MainNavBars>
    );
};

module.exports = Account;
