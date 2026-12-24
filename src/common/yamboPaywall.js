// Yammbo TV: textos del aviso "Hazte Premium" que sustituye a la reproduccion
// (ficha, reproductor y TV en vivo) cuando la cuenta no es Premium.
//
// Vive aparte porque lo usan tres pantallas que no se importan entre ellas.

const YAMBO_PAYWALL = {
    en: { title: 'Go Premium to watch', sub: 'Activate your subscription and watch the whole catalog on the web, mobile and TV.', button: 'Activate subscription', back: 'Back', close: 'Close' },
    es: { title: 'Hazte Premium para verlo', sub: 'Activa tu suscripción y mira todo el catálogo en la web, el móvil y la TV.', button: 'Activar suscripción', back: 'Volver', close: 'Cerrar' },
    pt: { title: 'Seja Premium para assistir', sub: 'Ative sua assinatura e assista a todo o catálogo na web, no celular e na TV.', button: 'Ativar assinatura', back: 'Voltar', close: 'Fechar' },
    fr: { title: 'Passez Premium pour regarder', sub: 'Activez votre abonnement et regardez tout le catalogue sur le web, le mobile et la TV.', button: 'Activer l\'abonnement', back: 'Retour', close: 'Fermer' },
};

// Yammbo TV: aviso cuando el navegador no alcanza el reproductor o sus CDNs
// (ISP/wifi bloqueando la conexion). Sustituye al contenido del reproductor.
const YAMBO_EMBED_BLOCKED = {
    en: {
        title: 'Playback is not working',
        sub: 'Your internet provider or Wi-Fi is blocking the player or the content server. Turn on a VPN or switch to mobile data, then try again.',
        retry: 'Try again',
    },
    es: {
        title: 'No se está reproduciendo',
        sub: 'Tu proveedor de internet o wifi está bloqueando el reproductor o el servidor de contenido. Activa una VPN o cambia a datos móviles y vuelve a intentarlo.',
        retry: 'Reintentar',
    },
    pt: {
        title: 'Não está reproduzindo',
        sub: 'Sua operadora de internet ou o Wi-Fi está bloqueando o reprodutor ou o servidor de conteúdo. Ative uma VPN ou use dados móveis e tente novamente.',
        retry: 'Tentar novamente',
    },
    fr: {
        title: 'La lecture ne fonctionne pas',
        sub: 'Votre fournisseur internet ou votre Wi-Fi bloque le lecteur ou le serveur de contenu. Activez un VPN ou utilisez les données mobiles, puis réessayez.',
        retry: 'Réessayer',
    },
};

const yamboPaywallText = (language) => {
    return YAMBO_PAYWALL[String(language || 'en').split('-')[0].toLowerCase()] || YAMBO_PAYWALL.en;
};

const yamboEmbedBlockedText = (language) => {
    return YAMBO_EMBED_BLOCKED[String(language || 'en').split('-')[0].toLowerCase()] || YAMBO_EMBED_BLOCKED.en;
};

module.exports = { YAMBO_PAYWALL, yamboPaywallText, yamboEmbedBlockedText };
