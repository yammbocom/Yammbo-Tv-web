// Copyright (C) 2017-2023 Smart code 203358507

if (typeof process.env.SENTRY_DSN === 'string') {
    const Sentry = require('@sentry/browser');
    Sentry.init({ dsn: process.env.SENTRY_DSN });
}

const Bowser = require('bowser');
const browser = Bowser.parse(window.navigator?.userAgent || '');
// Yammbo: iPad and iPhone Duo (inner display) may send a Mac user agent. Real Macs
// report no touch points; clearing the viewport on a touch screen renders at 980px.
const isTouchMac = /Macintosh/.test(window.navigator?.userAgent || '') && window.navigator?.maxTouchPoints > 1;
if (browser?.platform?.type === 'desktop' && !isTouchMac) {
    document.querySelector('meta[name="viewport"]')?.setAttribute('content', '');
}

const React = require('react');
const ReactDOM = require('react-dom/client');
const i18n = require('i18next');
const { initReactI18next } = require('react-i18next');
const stremioTranslations = require('stremio-translations');
const App = require('./App');
const { ensureWhoami } = require('stremio/common/useYamboUser');
const yamboTelemetry = require('stremio/common/yamboTelemetry');

// Yammbo TV: dispara /api/app-tv/whoami ASAP para que el estado de suscripción
// esté disponible antes del primer render del NavMenu/StreamsList. Si window.YAMBO_USER
// ya tiene subscription_active (ruta /app inyectó el script), ensureWhoami es no-op.
// La telemetría arranca cuando hay usuario (app_open, pantallas, cola de envío).
ensureWhoami().then(() => yamboTelemetry.start()).catch(() => null);

// Yammbo TV: claves propias y parches sobre stremio-translations.
//
// Van aqui y no dentro del paquete para que sobrevivan a un `pnpm install`.
// `ADDON_YAMMBO` es obligatoria: sin ella el selector de catalogos mostraria
// "YAMMBO" en mayusculas, porque el fallback de stringWithPrefix solo capitaliza
// la primera letra de la clave.
const yamboTranslationOverrides = {
    'en-US': {
        // Buscar vacío y Ajustes: textos cortos que caben en el móvil.
        SEARCH_ANYTHING: 'What do you want to watch?',
        SEARCH_CATEGORIES: 'Movies, series and channels',
        SEARCH_PERSONS: 'Actors and directors',
        SETTINGS_UI_LANGUAGE: 'App language',
        SETTINGS_SUBTITLES_LANGUAGE: 'Language',
        SETTINGS_SUBTITLES_SIZE: 'Size',
        SETTINGS_SUBTITLES_COLOR: 'Text color',
        SETTINGS_SUBTITLES_COLOR_BACKGROUND: 'Background',
        SETTINGS_SUBTITLES_COLOR_OUTLINE: 'Outline',
        SETTINGS_DEFAULT_AUDIO_TRACK: 'Preferred language',
        SETTINGS_BLUR_UNWATCHED_IMAGE: 'Blur unwatched episodes',
        SETTINGS_SEEK_KEY: 'Skip with arrow keys',
        SETTINGS_SEEK_KEY_SHIFT: 'Skip with Shift + arrow keys',
        AUTO_PLAY: 'Play next episode',
        SETTINGS_NEXT_VIDEO_POPUP_DURATION: 'Next episode notice',
        // Barra de pestañas (MainNavBars).
        YAMBO_TAB_HOME: 'Home',
        YAMBO_TAB_TV: 'TV',
        YAMBO_TAB_PODCASTS: 'Podcasts',
        YAMBO_TAB_SEARCH: 'Search',
        YAMBO_TAB_ACCOUNT: 'My account',
        // Yammbo: textos de búsqueda y ficha.
        YAMBO_SHOW_DETAILS: 'Details',
        YAMBO_ADDON_ADULT_BLOCKED: 'This addon declares adult content, so it cannot be installed on Yammbo Tv.',
        ADDON_YAMMBO: 'Yammbo picks',
        YAMBO_AND: 'and',
        YAMBO_ADDON_MANAGED: 'Included in Yammbo Tv',
        TYPE_anime: 'Anime',
        TYPE_collections: 'Collections',
        TYPE_events: 'Events',
        TYPE_music: 'Music',
    },
    'es-ES': {
        // Buscar vacío y Ajustes: textos cortos que caben en el móvil.
        SETTINGS: 'Ajustes',
        SEARCH_ANYTHING: '¿Qué quieres ver?',
        SEARCH_CATEGORIES: 'Películas, series y canales',
        SEARCH_PERSONS: 'Actores y directores',
        SETTINGS_UI_LANGUAGE: 'Idioma de la app',
        SETTINGS_SUBTITLES_LANGUAGE: 'Idioma',
        SETTINGS_SUBTITLES_SIZE: 'Tamaño',
        SETTINGS_SUBTITLES_COLOR: 'Color del texto',
        SETTINGS_SUBTITLES_COLOR_BACKGROUND: 'Fondo',
        SETTINGS_SUBTITLES_COLOR_OUTLINE: 'Contorno',
        SETTINGS_DEFAULT_AUDIO_TRACK: 'Idioma preferido',
        SETTINGS_BLUR_UNWATCHED_IMAGE: 'Difuminar episodios sin ver',
        SETTINGS_SEEK_KEY: 'Avance con las flechas',
        SETTINGS_SEEK_KEY_SHIFT: 'Avance con Mayús + flechas',
        AUTO_PLAY: 'Reproducir el siguiente episodio',
        SETTINGS_NEXT_VIDEO_POPUP_DURATION: 'Aviso del siguiente episodio',
        // Barra de pestañas (MainNavBars).
        YAMBO_TAB_HOME: 'Inicio',
        YAMBO_TAB_TV: 'TV',
        YAMBO_TAB_PODCASTS: 'Podcasts',
        YAMBO_TAB_SEARCH: 'Buscar',
        YAMBO_TAB_ACCOUNT: 'Mi cuenta',
        // Yammbo: textos de búsqueda y ficha; "Ver Todo" -> "Ver todo".
        SEARCH_OR_PASTE_LINK: 'Buscar',
        YAMBO_SHOW_DETAILS: 'Ver ficha',
        BUTTON_SEE_ALL: 'Ver todo',
        YAMBO_ADDON_ADULT_BLOCKED: 'Este complemento se declara de contenido para adultos, así que no se puede instalar en Yammbo Tv.',
        ADDON_YAMMBO: 'Selección Yammbo',
        YAMBO_AND: 'y',
        YAMBO_ADDON_MANAGED: 'Incluido en Yammbo Tv',
        TYPE_anime: 'Anime',
        TYPE_collections: 'Colecciones',
        TYPE_events: 'Eventos',
        TYPE_music: 'Música',
    },
    'pt-BR': {
        // Buscar vacío y Ajustes: textos cortos que caben en el móvil.
        SETTINGS: 'Ajustes',
        SEARCH_ANYTHING: 'O que você quer ver?',
        SEARCH_CATEGORIES: 'Filmes, séries e canais',
        SEARCH_PERSONS: 'Atores e diretores',
        SETTINGS_UI_LANGUAGE: 'Idioma do app',
        SETTINGS_SUBTITLES_LANGUAGE: 'Idioma',
        SETTINGS_SUBTITLES_SIZE: 'Tamanho',
        SETTINGS_SUBTITLES_COLOR: 'Cor do texto',
        SETTINGS_SUBTITLES_COLOR_BACKGROUND: 'Fundo',
        SETTINGS_SUBTITLES_COLOR_OUTLINE: 'Contorno',
        SETTINGS_DEFAULT_AUDIO_TRACK: 'Idioma preferido',
        SETTINGS_BLUR_UNWATCHED_IMAGE: 'Desfocar episódios não vistos',
        SETTINGS_SEEK_KEY: 'Avançar com as setas',
        SETTINGS_SEEK_KEY_SHIFT: 'Avançar com Shift + setas',
        AUTO_PLAY: 'Reproduzir o próximo episódio',
        SETTINGS_NEXT_VIDEO_POPUP_DURATION: 'Aviso do próximo episódio',
        // Barra de pestañas (MainNavBars).
        YAMBO_TAB_HOME: 'Início',
        YAMBO_TAB_TV: 'TV',
        YAMBO_TAB_PODCASTS: 'Podcasts',
        YAMBO_TAB_SEARCH: 'Buscar',
        YAMBO_TAB_ACCOUNT: 'Minha conta',
        // Yammbo: textos de busca e ficha; "Ver Tudo" -> "Ver tudo".
        SEARCH_OR_PASTE_LINK: 'Buscar',
        YAMBO_SHOW_DETAILS: 'Ver detalhes',
        BUTTON_SEE_ALL: 'Ver tudo',
        YAMBO_ADDON_ADULT_BLOCKED: 'Este complemento declara conteúdo adulto, portanto não pode ser instalado no Yammbo Tv.',
        ADDON_YAMMBO: 'Seleção Yammbo',
        YAMBO_AND: 'e',
        YAMBO_ADDON_MANAGED: 'Incluído no Yammbo Tv',
        TYPE_anime: 'Anime',
        TYPE_collections: 'Coleções',
        TYPE_events: 'Eventos',
        TYPE_music: 'Música',
    },
    'fr-FR': {
        // Buscar vacío y Ajustes: textos cortos que caben en el móvil.
        SEARCH_ANYTHING: 'Que voulez-vous regarder ?',
        SEARCH_CATEGORIES: 'Films, séries et chaînes',
        SEARCH_PERSONS: 'Acteurs et réalisateurs',
        SETTINGS_UI_LANGUAGE: 'Langue de l’app',
        SETTINGS_SUBTITLES_LANGUAGE: 'Langue',
        SETTINGS_SUBTITLES_SIZE: 'Taille',
        SETTINGS_SUBTITLES_COLOR: 'Couleur du texte',
        SETTINGS_SUBTITLES_COLOR_BACKGROUND: 'Arrière-plan',
        SETTINGS_SUBTITLES_COLOR_OUTLINE: 'Contour',
        SETTINGS_DEFAULT_AUDIO_TRACK: 'Langue préférée',
        SETTINGS_BLUR_UNWATCHED_IMAGE: 'Flouter les épisodes non vus',
        SETTINGS_SEEK_KEY: 'Avance avec les flèches',
        SETTINGS_SEEK_KEY_SHIFT: 'Avance avec Maj + flèches',
        AUTO_PLAY: 'Lire l’épisode suivant',
        SETTINGS_NEXT_VIDEO_POPUP_DURATION: 'Annonce de l’épisode suivant',
        // Barra de pestañas (MainNavBars).
        YAMBO_TAB_HOME: 'Accueil',
        YAMBO_TAB_TV: 'TV',
        YAMBO_TAB_PODCASTS: 'Podcasts',
        YAMBO_TAB_SEARCH: 'Rechercher',
        YAMBO_TAB_ACCOUNT: 'Mon compte',
        // Yammbo: textos de recherche et fiche (BUTTON_SEE_ALL en fr ya es "Voir tous", sin cambios).
        SEARCH_OR_PASTE_LINK: 'Rechercher',
        YAMBO_SHOW_DETAILS: 'Voir la fiche',
        YAMBO_ADDON_ADULT_BLOCKED: 'Ce module déclare du contenu pour adultes, il ne peut donc pas être installé sur Yammbo Tv.',
        ADDON_YAMMBO: 'Sélection Yammbo',
        YAMBO_AND: 'et',
        YAMBO_ADDON_MANAGED: 'Inclus dans Yammbo Tv',
        TYPE_anime: 'Anime',
        TYPE_collections: 'Collections',
        TYPE_events: 'Événements',
        TYPE_music: 'Musique',
    },
};

const translations = Object.fromEntries(Object.entries(stremioTranslations()).map(([key, value]) => {
    const translation = Object.assign({}, value);
    const overrides = yamboTranslationOverrides[key] || yamboTranslationOverrides['en-US'];
    Object.keys(overrides).forEach((k) => {
        // Las nuestras siempre mandan. Las TYPE_ solo rellenan huecos: si el
        // paquete ya trae ese tipo traducido a este idioma, su version es mejor
        // que la nuestra en ingles.
        // Lo mismo con los textos de Buscar y Ajustes en los idiomas sin bloque
        // propio (de, it...): se quedan con su traducción, no con el inglés.
        const keepOwn = k.indexOf('TYPE_') === 0 ||
            (!yamboTranslationOverrides[key] && /^(SETTINGS_|AUTO_PLAY$|SEARCH_(ANYTHING|CATEGORIES|PERSONS)$)/.test(k));
        if (!keepOwn || typeof translation[k] !== 'string') {
            translation[k] = overrides[k];
        }
    });
    return [key, { translation }];
}));

// Yammbo TV: auto-detectar idioma desde (1) window.YAMBO_USER.locale,
// (2) navigator.language, fallback 'en-US'. Código usado aquí = BCP-47
// (stremio-translations: en-US, es-ES, pt-BR, fr-FR, de-DE, it-IT, ...).
const yamboDetectInterfaceLanguage = function () {
    try {
        var available = Object.keys(translations);
        var shortMap = {
            'es': 'es-ES', 'en': 'en-US', 'pt': 'pt-BR', 'fr': 'fr-FR',
            'de': 'de-DE', 'it': 'it-IT', 'nl': 'nl-NL', 'pl': 'pl-PL',
            'ru': 'ru-RU', 'ar': 'ar-AR', 'tr': 'tr-TR', 'ja': 'ja-JP',
            'ko': 'ko-KR', 'zh': 'zh-CN', 'cs': 'cs-CZ', 'el': 'el-GR',
            'he': 'he-IL', 'hi': 'hi-IN', 'hr': 'hr-HR', 'hu': 'hu-HU',
            'id': 'id-ID', 'ro': 'ro-RO', 'sv': 'sv-SE', 'th': 'th-TH',
            'uk': 'uk-UA', 'vi': 'vi-VN', 'bg': 'bg-BG', 'da': 'da-DK',
            'fi': 'fi-FI', 'no': 'no-NO', 'sk': 'sk-SK', 'sl': 'sl-SI'
        };
        var tryCandidate = function (raw) {
            if (!raw) return null;
            raw = String(raw);
            if (available.indexOf(raw) !== -1) return raw;
            var short = raw.split('-')[0].toLowerCase();
            if (shortMap[short] && available.indexOf(shortMap[short]) !== -1) return shortMap[short];
            var pref = available.find(function (c) { return c.toLowerCase().indexOf(short + '-') === 0; });
            return pref || null;
        };
        var yu = (typeof window !== 'undefined') ? window.YAMBO_USER : null;
        var yamboLocale = (yu && yu.locale) ? yu.locale : null;
        var navLang = (typeof navigator !== 'undefined') ? (navigator.language || (navigator.languages && navigator.languages[0])) : null;
        return tryCandidate(yamboLocale) || tryCandidate(navLang) || 'en-US';
    } catch (e) { return 'en-US'; }
};

const yamboInitialLang = yamboDetectInterfaceLanguage();

i18n
    .use(initReactI18next)
    .init({
        resources: translations,
        lng: yamboInitialLang,
        fallbackLng: 'en-US',
        interpolation: {
            escapeValue: false
        }
    });

const root = ReactDOM.createRoot(document.getElementById('app'));
root.render(<App />);

if (process.env.NODE_ENV === 'production' && process.env.SERVICE_WORKER_DISABLED !== 'true' && process.env.SERVICE_WORKER_DISABLED !== true && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('service-worker.js')
            .catch((registrationError) => {
                console.error('SW registration failed: ', registrationError);
            });
    });
}
