// Yammbo TV: títulos que tenemos en versión oficial (YouTube de la distribuidora
// o cine clásico) y que además salen en el catálogo general, donde dependen de un
// reproductor externo. El Worker da la tabla id general -> ficha propia, con el id
// del catálogo (comx:<tmdb>) antes que el de IMDb.

const { useState, useEffect, useMemo } = require('react');

const URL_TITLES = '/extras/official.json';

const TEXTS = {
    en: { watch: 'Watch another version', episodes: 'episodes', short: 'Other version', general: 'Missing an episode? See the full title page' },
    es: { watch: 'Ver otra versión', episodes: 'capítulos', short: 'Otra versión', general: '¿Falta algún capítulo? Ver la ficha completa' },
    pt: { watch: 'Ver outra versão', episodes: 'capítulos', short: 'Outra versão', general: 'Falta algum capítulo? Ver a ficha completa' },
    fr: { watch: 'Voir une autre version', episodes: 'épisodes', short: 'Autre version', general: 'Il manque un épisode ? Voir la fiche complète' },
};

let titles = null;
let fetching = null;
// Series que se han pedido ver en la ficha general: ahí no se vuelve a redirigir
// en esta pestaña (sessionStorage aguanta la recarga).
const GENERAL_KEY = 'yamboGeneralTitles';
const generalChosen = new Set();
try {
    JSON.parse(window.sessionStorage.getItem(GENERAL_KEY) || '[]').forEach((id) => generalChosen.add(id));
} catch (_) { /* sin sessionStorage */ }

const chooseGeneral = (id) => {
    generalChosen.add(id);
    try {
        window.sessionStorage.setItem(GENERAL_KEY, JSON.stringify([...generalChosen]));
    } catch (_) { /* sin sessionStorage */ }
};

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

const yamboOfficialText = (language) => {
    return TEXTS[String(language || 'en').split('-')[0].toLowerCase()] || TEXTS.en;
};

module.exports = useYamboOfficial;
module.exports.generalChosen = generalChosen;
module.exports.chooseGeneral = chooseGeneral;
module.exports.yamboOfficialText = yamboOfficialText;
