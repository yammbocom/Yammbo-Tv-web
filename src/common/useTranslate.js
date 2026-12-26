// Copyright (C) 2017-2023 Smart code 203358507

const { useCallback } = require('react');
const { useTranslation } = require('react-i18next');

const useTranslate = () => {
    const { t } = useTranslation();

    const string = useCallback((key) => t(key), [t]);

    const stringWithPrefix = useCallback((value, prefix, fallback = null) => {
        const key = `${prefix}${value}`;
        const defaultValue = fallback ?? value.charAt(0).toUpperCase() + value.slice(1);

        return t(key, {
            defaultValue,
        });
    }, [t]);

    const catalogTitle = useCallback(({ addon, id, name, type } = {}, withType = true) => {
        if (addon && id && name) {
            const partialKey = `${addon.manifest.id.split('.').join('_')}_${id}`;
            const translatedName = stringWithPrefix(partialKey, 'CATALOG_', name);

            if (type && withType) {
                const translatedType = stringWithPrefix(type, 'TYPE_');
                // Yammbo: sin sufijo " - <tipo>" si el nombre ya contiene el tipo
                // ("Películas populares - Película"); "Acción - Película" lo conserva.
                const plain = (text) => String(text).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
                // Los nombres de catálogo están en español: con la interfaz en otro
                // idioma también cuenta el tipo en español ("Películas - Movie").
                const typeStems = [translatedType, { movie: 'Películas', series: 'Series' }[type] || '']
                    .map((text) => plain(text).trim().replace(/s$/, ''))
                    .filter((text) => text.length > 0);
                if (typeStems.some((stem) => plain(translatedName).includes(stem))) {
                    return translatedName;
                }
                return `${translatedName} - ${translatedType}`;
            }

            return translatedName;
        }

        return null;
    }, [stringWithPrefix]);

    return {
        string,
        stringWithPrefix,
        catalogTitle,
    };
};

module.exports = useTranslate;
