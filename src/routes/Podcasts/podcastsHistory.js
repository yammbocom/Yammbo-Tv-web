// Yammbo Tv: "Seguir escuchando" de los podcasts. Se guarda en el navegador, separado por cuenta:
// el último episodio de cada programa y por dónde iba cada episodio.

const PREFIX = 'yamboPodcastsHistory:';
const MAX_SHOWS = 20;
const MAX_MARKS = 40;
// Menos de esto no cuenta como empezado; a partir de FINISHED, como terminado.
const STARTED_SECONDS = 15;
const FINISHED = 0.95;
// Un programa que da «no existe» puede ser un fallo pasajero: solo se olvida si sigue así un día después.
const MISSING_MS = 24 * 3600 * 1000;

const read = (uid) => {
    try {
        const list = JSON.parse(window.localStorage.getItem(PREFIX + uid));
        return Array.isArray(list) ? list.filter((entry) => entry && typeof entry.id === 'string' && entry.episode && typeof entry.episode.id === 'string') : [];
    } catch (_) {
        return [];
    }
};
const write = (uid, list) => {
    try {
        window.localStorage.setItem(PREFIX + uid, JSON.stringify(list.slice(0, MAX_SHOWS)));
    } catch (_) {
        // Sin almacenamiento: no se recuerda.
    }
};

const save = (uid, podcast, episode, time, duration) => {
    if (!(time >= STARTED_SECONDS) || !(duration > 0)) {
        return;
    }
    const list = read(uid);
    const previous = list.find((entry) => entry.id === podcast.id);
    const marks = Object.entries({ ...(previous && previous.marks), [episode.id]: null })
        .filter(([id]) => id !== episode.id)
        .slice(-(MAX_MARKS - 1));
    marks.push([episode.id, [Math.floor(time), Math.floor(duration)]]);
    write(uid, [
        {
            id: podcast.id,
            title: podcast.title,
            cover: podcast.cover,
            episode: { id: episode.id, title: episode.title, thumb: episode.thumb },
            marks: Object.fromEntries(marks)
        },
        ...list.filter((entry) => entry.id !== podcast.id)
    ]);
};
const remove = (uid, id) => write(uid, read(uid).filter((entry) => entry.id !== id));
const seen = (uid, id, found) => {
    const list = read(uid);
    const entry = list.find((item) => item.id === id);
    if (!entry || (found && !entry.missing)) {
        return;
    }
    if (found) {
        delete entry.missing;
    } else if (!entry.missing) {
        entry.missing = Date.now();
    } else if (Date.now() - entry.missing > MISSING_MS) {
        list.splice(list.indexOf(entry), 1);
    }
    write(uid, list);
};
const get = (uid, id) => read(uid).find((entry) => entry.id === id) || null;

const progress = (entry, episodeId) => {
    const mark = entry && entry.marks && entry.marks[episodeId];
    return Array.isArray(mark) && mark[1] > 0 ? Math.min(1, mark[0] / mark[1]) : 0;
};
// Segundo desde el que seguir; 0 si no se empezó o ya se terminó.
const resumeAt = (entry, episodeId) => {
    const done = progress(entry, episodeId);
    return done > 0 && done < FINISHED ? entry.marks[episodeId][0] : 0;
};
const pending = (uid) => read(uid).filter((entry) => resumeAt(entry, entry.episode.id) > 0);

module.exports = { save, remove, seen, get, progress, resumeAt, pending };
