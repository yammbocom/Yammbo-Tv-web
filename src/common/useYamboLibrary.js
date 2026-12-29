// Yammbo TV: Mi Biblioteca, la misma en la ficha, en Explorar y en su página.

const React = require('react');
const { useTranslation } = require('react-i18next');
const { useToast } = require('./Toast');
const createAccountList = require('./yamboAccountList');

const FAILED = {
    es: { title: 'No se pudo guardar', message: 'Comprueba tu conexión e inténtalo de nuevo.' },
    en: { title: 'Could not be saved', message: 'Check your connection and try again.' },
    pt: { title: 'Não foi possível salvar', message: 'Verifique sua conexão e tente novamente.' },
    fr: { title: 'Enregistrement impossible', message: 'Vérifiez votre connexion et réessayez.' },
};

const list = createAccountList({ url: '/api/app-tv/library', storageKey: 'yambo_library' });

const libraryType = (type) => type === 'movie' || type === 'series' ? type : 'channel';
const isSame = (item, id, type) => item.meta_id === id && item.meta_type === type;
const shortUrl = (url) => typeof url === 'string' && url.length > 0 && url.length <= 512 ? url : null;
const numberOrNull = (value) => isFinite(value) ? value : null;

// Los límites son los del servidor: un campo de más tumbaría el añadido entero.
const toItem = (meta) => ({
    meta_id: meta.id,
    meta_type: libraryType(meta.type),
    name: String(meta.name || meta.id).slice(0, 255),
    poster: shortUrl(meta.poster)
});
const toBody = (meta) => {
    const { name, poster, ...ids } = toItem(meta);
    const year = meta.year || meta.releaseInfo;
    return {
        ...ids,
        in_library: true,
        meta_name: name,
        meta_poster: poster,
        meta_background: shortUrl(meta.background),
        meta_year: year ? String(year).slice(0, 16) : null,
        meta_rating: numberOrNull(parseFloat(meta.imdbRating)),
        meta_runtime: numberOrNull(parseInt(meta.runtime, 10)),
        meta_genres: Array.isArray(meta.genres) ? meta.genres : null
    };
};

const add = (meta) => {
    const item = toItem(meta);
    return list.change(
        (items) => [item].concat(items.filter((other) => !isSame(other, item.meta_id, item.meta_type))),
        '/toggle',
        toBody(meta)
    );
};
const remove = (item) => list.change(
    (items) => items.filter((other) => !isSame(other, item.meta_id, item.meta_type)),
    '/toggle',
    { meta_id: item.meta_id, meta_type: item.meta_type, meta_name: item.name, in_library: false }
);

const useFailedToast = () => {
    const { i18n } = useTranslation();
    const toast = useToast();
    const language = String(i18n && i18n.language || 'en').split('-')[0].toLowerCase();
    return React.useCallback(() => {
        toast.show({ type: 'error', timeout: 4000, ...(FAILED[language] || FAILED.en) });
    }, [toast, language]);
};

const useYamboLibrary = (active) => {
    const state = list.useList();
    list.useRefresh(active);
    const onFailed = useFailedToast();
    const removeItem = React.useCallback((item) => {
        remove(item).catch(onFailed);
    }, [onFailed]);
    return { ...state, load: list.load, remove: removeItem };
};

// Botón «Añadir / Quitar» de un título. `meta`: null mientras no haya cargado.
const useYamboInLibrary = (meta, active) => {
    const id = meta ? meta.id : null;
    const type = meta ? libraryType(meta.type) : null;
    const inLibrary = list.useList((state) => id !== null && state.items.some((item) => isSame(item, id, type)));
    list.useRefresh(active);
    const onFailed = useFailedToast();
    const toggle = React.useCallback(() => {
        if (meta === null) {
            return;
        }
        const item = toItem(meta);
        (inLibrary ? remove(item) : add(meta)).catch(onFailed);
    }, [meta, inLibrary, onFailed]);
    return [inLibrary, toggle];
};

module.exports = { useYamboLibrary, useYamboInLibrary };
