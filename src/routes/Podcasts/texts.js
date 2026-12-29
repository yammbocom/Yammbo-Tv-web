// Yammbo Tv: textos de la sección Podcasts. `rows` traduce las filas por su clave.

const T = {
    es: {
        title: 'Podcasts', search: 'Buscar podcasts', clear: 'Borrar', noResults: 'Sin resultados', error: 'No se pudo cargar.', retry: 'Reintentar', back: 'Volver', more: 'Ver más', less: 'Ver menos', episodes: 'Episodios', moreEpisodes: 'Mostrar más episodios', close: 'Cerrar', notFound: 'Este podcast no está disponible', openYoutube: 'Abrir en YouTube', cantPlay: 'Este episodio no se puede reproducir aquí', nextEpisode: 'Siguiente episodio',
        all: 'Todo', seeAll: 'Ver todo', featured: 'Destacado', playLatest: 'Reproducir lo último', details: 'Ver episodios', continueListening: 'Seguir escuchando', resume: 'Continuar', remove: 'Quitar', newEpisodes: 'Episodios recientes', count: (n) => n === 1 ? '1 episodio' : `${n} episodios`, searchEpisodes: 'Buscar en los episodios', newest: 'Recientes', oldest: 'Antiguos', popular: 'Más vistos', nowPlaying: 'Reproduciendo', order: 'Ordenar', skipping: 'Este episodio no está disponible. Pasando al siguiente…',
        rows: { popular: 'Populares', mystery: 'Misterio y terror', crime: 'Crimen y casos reales', comedy: 'Comedia', talk: 'Conversaciones', growth: 'Crecimiento personal', health: 'Salud y bienestar', history: 'Historia', science: 'Ciencia y tecnología', sports: 'Deportes', money: 'Negocios y dinero', culture: 'Cine, libros y juegos', news: 'Actualidad', family: 'Niños y familia', faith: 'Fe y espiritualidad' }
    },
    en: {
        title: 'Podcasts', search: 'Search podcasts', clear: 'Clear', noResults: 'No results', error: 'Could not be loaded.', retry: 'Retry', back: 'Back', more: 'See more', less: 'See less', episodes: 'Episodes', moreEpisodes: 'Show more episodes', close: 'Close', notFound: 'This podcast is not available', openYoutube: 'Open in YouTube', cantPlay: 'This episode can\'t be played here', nextEpisode: 'Next episode',
        all: 'All', seeAll: 'See all', featured: 'Featured', playLatest: 'Play latest', details: 'See episodes', continueListening: 'Continue listening', resume: 'Resume', remove: 'Remove', newEpisodes: 'New episodes', count: (n) => n === 1 ? '1 episode' : `${n} episodes`, searchEpisodes: 'Search episodes', newest: 'Newest', oldest: 'Oldest', popular: 'Most viewed', nowPlaying: 'Now playing', order: 'Sort', skipping: 'This episode is not available. Skipping to the next one…',
        rows: { popular: 'Popular', mystery: 'Mystery and horror', crime: 'True crime', comedy: 'Comedy', talk: 'Conversations', growth: 'Personal growth', health: 'Health and wellness', history: 'History', science: 'Science and tech', sports: 'Sports', money: 'Business and money', culture: 'Film, books and games', news: 'News', family: 'Kids and family', faith: 'Faith and spirituality' }
    },
    pt: {
        title: 'Podcasts', search: 'Buscar podcasts', clear: 'Limpar', noResults: 'Sem resultados', error: 'Não foi possível carregar.', retry: 'Tentar de novo', back: 'Voltar', more: 'Ver mais', less: 'Ver menos', episodes: 'Episódios', moreEpisodes: 'Mostrar mais episódios', close: 'Fechar', notFound: 'Este podcast não está disponível', openYoutube: 'Abrir no YouTube', cantPlay: 'Este episódio não pode ser reproduzido aqui', nextEpisode: 'Próximo episódio',
        all: 'Tudo', seeAll: 'Ver tudo', featured: 'Destaque', playLatest: 'Reproduzir o mais recente', details: 'Ver episódios', continueListening: 'Continuar ouvindo', resume: 'Continuar', remove: 'Remover', newEpisodes: 'Episódios recentes', count: (n) => n === 1 ? '1 episódio' : `${n} episódios`, searchEpisodes: 'Buscar nos episódios', newest: 'Recentes', oldest: 'Antigos', popular: 'Mais vistos', nowPlaying: 'Reproduzindo', order: 'Ordenar', skipping: 'Este episódio não está disponível. Indo para o próximo…',
        rows: { popular: 'Populares', mystery: 'Mistério e terror', crime: 'Crimes reais', comedy: 'Comédia', talk: 'Conversas', growth: 'Crescimento pessoal', health: 'Saúde e bem-estar', history: 'História', science: 'Ciência e tecnologia', sports: 'Esportes', money: 'Negócios e dinheiro', culture: 'Cinema, livros e jogos', news: 'Atualidade', family: 'Crianças e família', faith: 'Fé e espiritualidade' }
    },
    fr: {
        title: 'Podcasts', search: 'Rechercher des podcasts', clear: 'Effacer', noResults: 'Aucun résultat', error: 'Impossible de charger.', retry: 'Réessayer', back: 'Retour', more: 'Voir plus', less: 'Voir moins', episodes: 'Épisodes', moreEpisodes: 'Afficher plus d\'épisodes', close: 'Fermer', notFound: 'Ce podcast n\'est pas disponible', openYoutube: 'Ouvrir dans YouTube', cantPlay: 'Cet épisode ne peut pas être lu ici', nextEpisode: 'Épisode suivant',
        all: 'Tout', seeAll: 'Tout voir', featured: 'À la une', playLatest: 'Lire le dernier', details: 'Voir les épisodes', continueListening: 'Reprendre l\'écoute', resume: 'Reprendre', remove: 'Retirer', newEpisodes: 'Épisodes récents', count: (n) => n === 1 ? '1 épisode' : `${n} épisodes`, searchEpisodes: 'Rechercher un épisode', newest: 'Récents', oldest: 'Anciens', popular: 'Les plus vus', nowPlaying: 'En lecture', order: 'Trier', skipping: 'Cet épisode n\'est pas disponible. Passage au suivant…',
        rows: { popular: 'Populaires', mystery: 'Mystère et horreur', crime: 'Affaires criminelles', comedy: 'Comédie', talk: 'Conversations', growth: 'Développement personnel', health: 'Santé et bien-être', history: 'Histoire', science: 'Science et technologie', sports: 'Sports', money: 'Affaires et argent', culture: 'Cinéma, livres et jeux', news: 'Actualité', family: 'Enfants et famille', faith: 'Foi et spiritualité' }
    },
};

// La API da las fechas ya escritas en español; en los demás idiomas se escriben aquí.
const formatDate = (language, published, spanish) => {
    if (language === 'es' || typeof published !== 'number') {
        return language === 'es' ? spanish : '';
    }
    const days = (Date.now() / 1000 - published) / 86400;
    try {
        if (days < 7) {
            const relative = new Intl.RelativeTimeFormat(language, { numeric: 'always' });
            return days < 1 ? relative.format(-Math.max(1, Math.floor(days * 24)), 'hour') : relative.format(-Math.floor(days), 'day');
        }
        return new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', year: days > 300 ? 'numeric' : undefined }).format(new Date(published * 1000));
    } catch (_) {
        return '';
    }
};

const getText = (i18nLanguage) => {
    const code = String(i18nLanguage || 'es').split('-')[0].toLowerCase();
    const language = T[code] ? code : 'en';
    return {
        ...T[language],
        date: (item) => formatDate(language, item.published, item.date),
        row: (row) => T[language].rows[row.key] || row.title
    };
};

module.exports = getText;
