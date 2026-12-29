// Yammbo TV — Library component independiente de Stremio Cloud.
// Consume /api/app-tv/library (Laravel backend).

const React = require('react');
const { useTranslation } = require('react-i18next');
const { useRouteFocused } = require('stremio-router');
const { MetaItem } = require('stremio/components');
const { useYamboLibrary } = require('stremio/common/useYamboLibrary');
const YamboTitles = require('./YamboTitles');

const T = {
    en: {
        title: 'Your Library',
        empty_title: 'Your library is empty',
        empty_body: 'Browse the catalog and add titles to see them here.',
    },
    es: {
        title: 'Mi Biblioteca',
        empty_title: 'Tu biblioteca está vacía',
        empty_body: 'Explora el catálogo y añade títulos para verlos aquí.',
    },
    pt: {
        title: 'Sua Biblioteca',
        empty_title: 'Sua biblioteca está vazia',
        empty_body: 'Explore o catálogo e adicione títulos para vê-los aqui.',
    },
    fr: {
        title: 'Votre bibliothèque',
        empty_title: 'Votre bibliothèque est vide',
        empty_body: 'Parcourez le catalogue et ajoutez des titres pour les voir ici.',
    },
};

const REMOVE = { en: 'Remove', es: 'Quitar', pt: 'Remover', fr: 'Supprimer' };

const YamboLibrary = () => {
    const { i18n } = useTranslation();
    const removeTitle = REMOVE[String(i18n && i18n.language || 'en').split('-')[0].toLowerCase()] || REMOVE.en;
    const { items, status, load, remove } = useYamboLibrary(useRouteFocused());
    const renderItem = (item) => {
        // La biblioteca guarda los canales como 'channel'; su ficha es la de 'tv'.
        const type = item.meta_type === 'channel' ? 'tv' : item.meta_type;
        return (
            <MetaItem
                key={`${item.meta_type}|${item.meta_id}`}
                type={type}
                name={item.name}
                poster={item.poster}
                posterShape={'poster'}
                deepLinks={{ metaDetailsVideos: `#/detail/${type}/${encodeURIComponent(item.meta_id)}` }}
                dismissTitle={removeTitle}
                onDismissClick={(event) => {
                    event.nativeEvent.selectPrevented = true;
                    remove(item);
                }}
            />
        );
    };

    return <YamboTitles route={'library'} texts={T} items={items} status={status} onRetry={load} renderItem={renderItem} />;
};

module.exports = YamboLibrary;
