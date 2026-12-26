// Yammbo TV: títulos que tenemos en versión oficial (YouTube de la distribuidora
// o cine clásico) y que además salen en el catálogo general, donde dependen de un
// reproductor externo. El Worker da la tabla id general -> ficha propia, con el id
// del catálogo (comx:<tmdb>) antes que el de IMDb.

const { useState, useEffect, useMemo } = require('react');
const { replaceHash } = require('./yamboHistory');

const URL_TITLES = '/extras/official.json';

const TEXTS = {
    en: { watch: 'Watch another version', episodes: 'episodes', short: 'Other version', general: 'Missing an episode? See the full title page' },
    es: { watch: 'Ver otra versión', episodes: 'capítulos', short: 'Otra versión', general: '¿Falta algún capítulo? Ver la ficha completa' },
    pt: { watch: 'Ver outra versão', episodes: 'capítulos', short: 'Outra versão', general: 'Falta algum capítulo? Ver a ficha completa' },
    fr: { watch: 'Voir une autre version', episodes: 'épisodes', short: 'Autre version', general: 'Il manque un épisode ? Voir la fiche complète' },
};

let titles = null;
let fetching = null;
// Título que se ha pedido ver en la ficha general con el enlace: ahí no se salta a
// la nuestra. Vale mientras se siga en ese título (ficha, capítulo y reproductor);
// sessionStorage aguanta la recarga.
const GENERAL_KEY = 'yamboGeneralTitle';
let generalChosen = null;

const chooseGeneral = (id) => {
    generalChosen = id;
    try {
        if (id === null) window.sessionStorage.removeItem(GENERAL_KEY);
        else window.sessionStorage.setItem(GENERAL_KEY, id);
    } catch (_) { /* sin sessionStorage */ }
};

const forgetGeneralElsewhere = () => {
    if (generalChosen === null) return;
    const ids = window.location.hash.split(/[/?]/).map((part) => {
        try { return decodeURIComponent(part); } catch (_) { return part; }
    });
    if (!ids.includes(generalChosen)) chooseGeneral(null);
};

try {
    generalChosen = window.sessionStorage.getItem(GENERAL_KEY);
} catch (_) { /* sin sessionStorage */ }
forgetGeneralElsewhere();
window.addEventListener('hashchange', forgetGeneralElsewhere);

const loadTitles = () => {
    if (titles) return Promise.resolve(titles);
    if (!fetching) {
        fetching = fetch(URL_TITLES)
            .then((res) => res.ok ? res.json() : Promise.reject(new Error(String(res.status))))
            .then((data) => { titles = data.titles || {}; return titles; })
            .catch(() => ({}))
            .finally(() => { fetching = null; });
    }
    return fetching;
};

const titleHash = (type, id) => type === 'movie' ?
    `#/detail/movie/${encodeURIComponent(id)}/${encodeURIComponent(id)}`
    :
    `#/detail/series/${encodeURIComponent(id)}`;

// Capítulos que trae la ficha general: la mayoría de nuestras series no están ahí.
const generalEpisodes = (id) => fetch(`/meta/series/${encodeURIComponent(id)}.json`)
    .then((res) => res.ok ? res.json() : null)
    .then((data) => data && data.meta && Array.isArray(data.meta.videos) ? data.meta.videos.length : 0)
    .catch(() => 0);

// { official, fromStart } en una ficha general que tiene versión propia, { general }
// en la ficha propia de una serie si la general trae más capítulos, null en el resto.
const useYamboOfficial = (type, id) => {
    const [table, setTable] = useState(titles);
    useEffect(() => {
        let alive = true;
        loadTitles().then((loaded) => { if (alive) setTable(loaded); });
        return () => { alive = false; };
    }, [id]);
    const generalId = useMemo(() => {
        return table && type === 'series' && typeof id === 'string' && id.startsWith('extras:ytlist:') ?
            Object.keys(table).find((key) => table[key].id === id) || null
            :
            null;
    }, [table, type, id]);
    const [fuller, setFuller] = useState(null);
    useEffect(() => {
        if (!generalId) return;
        let alive = true;
        generalEpisodes(generalId).then((count) => {
            if (alive && count > table[generalId].episodes) setFuller(generalId);
        });
        return () => { alive = false; };
    }, [table, generalId]);
    return useMemo(() => {
        if (!table || typeof id !== 'string') return null;
        const own = Object.prototype.hasOwnProperty.call(table, id) ? table[id] : null;
        if (own && own.type === type) {
            return { official: titleHash(own.type, own.id), episodes: own.episodes || null, fromStart: own.fromStart === true };
        }
        return generalId !== null && fuller === generalId ? { general: titleHash(type, generalId), generalId } : null;
    }, [table, type, id, generalId, fuller]);
};

// Abre nuestra ficha en lugar de la general, se llegue como se llegue (búsqueda,
// Seguir viendo, un enlace a un capítulo), salvo que se haya pedido la general.
const useOpenOfficial = (yamboOfficial, id, active) => {
    useEffect(() => {
        if (active && yamboOfficial && yamboOfficial.fromStart && generalChosen !== id) {
            replaceHash(yamboOfficial.official);
        }
    }, [active, yamboOfficial, id]);
};

const yamboOfficialText = (language) => {
    return TEXTS[String(language || 'en').split('-')[0].toLowerCase()] || TEXTS.en;
};

module.exports = useYamboOfficial;
module.exports.useOpenOfficial = useOpenOfficial;
module.exports.chooseGeneral = chooseGeneral;
module.exports.yamboOfficialText = yamboOfficialText;
