// Yammbo TV: datos de la portada (carrusel, estrenos y filas propias).

const React = require('react');
const { fetchJson } = require('stremio/common/yamboOpenChannel');

const HOME_URL = '/extras/home.json';
const PODCASTS_URL = '/api/app-tv/podcasts/home';
const cinemaUrl = (language) => `/api/app-tv/cinema?lang=${language}`;

const TEXTS = {
    es: {
        featured: 'Destacados', watch: 'Ver ahora', listen: 'Ver el último episodio', resume: 'Seguir viendo', more: 'Más información',
        previous: 'Anterior', next: 'Siguiente', pause: 'Pausar', play: 'Reanudar', episodes: 'capítulos', podcastEpisodes: 'episodios',
        kinds: { series: 'Serie', film: 'Película', classic: 'Cine clásico', doc: 'Documental', podcast: 'Podcast' },
        rows: { cinema: 'Estrenos y próximamente', films: 'Películas completas', series: 'Series y telenovelas', anime: 'Anime', docs: 'Documentales', classicHorror: 'Terror clásico', classicComedy: 'Comedias de siempre', classicNoir: 'Cine negro y suspense', classicAdventure: 'Aventuras y oeste', classicDrama: 'Dramas y romances', podcasts: 'Podcasts' },
        inCinemas: 'En cines', since: 'En cines desde el', from: 'En cines el', trailer: 'Tráiler oficial', where: 'Dónde verla', offers: 'Ver opciones',
    },
    en: {
        featured: 'Featured', watch: 'Watch now', listen: 'Watch the latest episode', resume: 'Keep watching', more: 'More info',
        previous: 'Previous', next: 'Next', pause: 'Pause', play: 'Resume', episodes: 'episodes', podcastEpisodes: 'episodes',
        kinds: { series: 'Series', film: 'Movie', classic: 'Classic film', doc: 'Documentary', podcast: 'Podcast' },
        rows: { cinema: 'New and coming soon', films: 'Full movies', series: 'Series and telenovelas', anime: 'Anime', docs: 'Documentaries', classicHorror: 'Classic horror', classicComedy: 'Timeless comedies', classicNoir: 'Film noir and suspense', classicAdventure: 'Adventure and westerns', classicDrama: 'Drama and romance', podcasts: 'Podcasts' },
        inCinemas: 'In theaters', since: 'In theaters since', from: 'In theaters', trailer: 'Official trailer', where: 'Where to watch', offers: 'See options',
    },
    pt: {
        featured: 'Destaques', watch: 'Assistir agora', listen: 'Assistir ao último episódio', resume: 'Continuar assistindo', more: 'Mais informações',
        previous: 'Anterior', next: 'Próximo', pause: 'Pausar', play: 'Retomar', episodes: 'capítulos', podcastEpisodes: 'episódios',
        kinds: { series: 'Série', film: 'Filme', classic: 'Cinema clássico', doc: 'Documentário', podcast: 'Podcast' },
        rows: { cinema: 'Estreias e em breve', films: 'Filmes completos', series: 'Séries e novelas', anime: 'Anime', docs: 'Documentários', classicHorror: 'Terror clássico', classicComedy: 'Comédias de sempre', classicNoir: 'Filme noir e suspense', classicAdventure: 'Aventura e faroeste', classicDrama: 'Drama e romance', podcasts: 'Podcasts' },
        inCinemas: 'Nos cinemas', since: 'Nos cinemas desde', from: 'Nos cinemas em', trailer: 'Trailer oficial', where: 'Onde assistir', offers: 'Ver opções',
    },
    fr: {
        featured: 'À la une', watch: 'Regarder', listen: 'Voir le dernier épisode', resume: 'Continuer', more: 'Plus d\'infos',
        previous: 'Précédent', next: 'Suivant', pause: 'Mettre en pause', play: 'Reprendre', episodes: 'épisodes', podcastEpisodes: 'épisodes',
        kinds: { series: 'Série', film: 'Film', classic: 'Film classique', doc: 'Documentaire', podcast: 'Podcast' },
        rows: { cinema: 'Nouveautés et prochainement', films: 'Films complets', series: 'Séries et telenovelas', anime: 'Anime', docs: 'Documentaires', classicHorror: 'Horreur classique', classicComedy: 'Comédies cultes', classicNoir: 'Film noir et suspense', classicAdventure: 'Aventure et western', classicDrama: 'Drame et romance', podcasts: 'Podcasts' },
        inCinemas: 'Au cinéma', since: 'Au cinéma depuis le', from: 'Au cinéma le', trailer: 'Bande-annonce officielle', where: 'Où le voir', offers: 'Voir les options',
    },
};

const languageOf = (language) => {
    const code = String(language || 'en').split('-')[0].toLowerCase();
    return Object.prototype.hasOwnProperty.call(TEXTS, code) ? code : 'en';
};

// { data, failed }: mientras carga las dos son falsas.
const useJson = (url) => {
    const [state, setState] = React.useState({ url: null, data: null, failed: false });
    React.useEffect(() => {
        let alive = true;
        fetchJson(url).then(
            (data) => alive && setState({ url, data, failed: false }),
            () => alive && setState({ url, data: null, failed: true })
        );
        return () => { alive = false; };
    }, [url]);
    return state.url === url ? state : { url, data: null, failed: false };
};

const detailHref = ({ type, id }) => type === 'movie' ?
    `#/detail/movie/${encodeURIComponent(id)}/${encodeURIComponent(id)}`
    :
    `#/detail/${type}/${encodeURIComponent(id)}`;

const discoverHref = (type, catalog) =>
    `#/discover/${encodeURIComponent(`${window.location.origin}/extras/manifest.json`)}/${type}/${encodeURIComponent(catalog)}`;

module.exports = { HOME_URL, PODCASTS_URL, cinemaUrl, TEXTS, languageOf, useJson, detailHref, discoverHref };
