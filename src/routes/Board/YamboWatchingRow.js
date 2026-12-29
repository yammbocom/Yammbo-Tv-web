// Yammbo TV: fila «Continuar viendo» del inicio. Va en su propio componente para
// que guardar el avance no vuelva a pintar todo el inicio.

const React = require('react');
const PropTypes = require('prop-types');
const { useRouteFocused } = require('stremio-router');
const useTranslate = require('stremio/common/useTranslate');
const { useYamboWatching, useRefreshWatching } = require('stremio/common/yamboWatching');
const { MetaRow, YamboWatchingItem } = require('stremio/components');

const MAX_ITEMS = 30;
const selectItems = (state) => state.items;
const getKey = (item) => `${item.meta_type}|${item.meta_id}`;

const YamboWatchingRow = ({ className }) => {
    const t = useTranslate();
    const items = useYamboWatching(selectItems);
    useRefreshWatching(useRouteFocused());
    const catalog = React.useMemo(() => ({
        items,
        deepLinks: { library: '#/continuewatching' }
    }), [items]);
    return items.length > 0 ?
        <MetaRow
            className={className}
            title={t.string('BOARD_CONTINUE_WATCHING')}
            catalog={catalog}
            itemComponent={YamboWatchingItem}
            itemKey={getKey}
            limit={MAX_ITEMS}
            scrollable={true}
        />
        :
        null;
};

YamboWatchingRow.propTypes = {
    className: PropTypes.string,
};

module.exports = YamboWatchingRow;
