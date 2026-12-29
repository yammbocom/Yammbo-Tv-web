// Yammbo TV: todo lo empezado (#/continuewatching), el «Ver todo» del inicio.

const React = require('react');
const { useRouteFocused } = require('stremio-router');
const { YamboWatchingItem } = require('stremio/components');
const { load, useYamboWatching, useRefreshWatching } = require('stremio/common/yamboWatching');
const YamboTitles = require('../Library/YamboTitles');

const T = {
    en: {
        title: 'Continue watching',
        empty_title: 'You have not started anything yet',
        empty_body: 'What you start watching will be saved here so you can pick it up later.',
    },
    es: {
        title: 'Continuar viendo',
        empty_title: 'Todavía no has empezado nada',
        empty_body: 'Lo que empieces a ver se guarda aquí para que sigas cuando quieras.',
    },
    pt: {
        title: 'Continuar assistindo',
        empty_title: 'Você ainda não começou nada',
        empty_body: 'O que você começar a ver fica salvo aqui para continuar quando quiser.',
    },
    fr: {
        title: 'Reprendre la lecture',
        empty_title: 'Vous n\'avez encore rien commencé',
        empty_body: 'Ce que vous commencez à regarder est enregistré ici pour reprendre plus tard.',
    },
};

const renderItem = (item) => <YamboWatchingItem key={`${item.meta_type}|${item.meta_id}`} {...item} />;

const ContinueWatching = () => {
    const { items, status } = useYamboWatching();
    useRefreshWatching(useRouteFocused());
    return <YamboTitles route={'board'} texts={T} items={items} status={status} onRetry={load} renderItem={renderItem} />;
};

module.exports = ContinueWatching;
