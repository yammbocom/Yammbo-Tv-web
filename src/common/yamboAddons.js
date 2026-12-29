// Yammbo TV: identidad de los complementos que gestionamos nosotros.
//
// Vive aparte porque lo necesitan dos sitios que no se importan entre ellos:
// la política de addons (App/App.js) y la pantalla /app/#/addons.

const YAMBO_PREMIUM_ID = 'com.yammbo.premium';
const YAMBO_CATALOG_ID = 'com.yammbo.tv';
// Canales en vivo (Worker yammbo-iptv en /iptv/*, lista de iptv-org filtrada a
// lo que el navegador puede reproducir). El catálogo lo ve todo el mundo;
// reproducir un canal es solo Premium (LiveTv, ficha y reproductor).
const YAMBO_IPTV_ID = 'com.yammbo.iptv';
// Contenido gratis (películas, series, anime, documentales y cine clásico)
// servido por el mismo Worker que la TV en vivo en /extras/*.
const YAMBO_EXTRAS_ID = 'com.yammbo.extras';
const YAMBO_MANAGED_IDS = [YAMBO_PREMIUM_ID, YAMBO_CATALOG_ID, YAMBO_IPTV_ID, YAMBO_EXTRAS_ID];

// Id del catálogo curado propio, tal y como lo declara nuestro manifest en
// `addonCatalogs`. Se usa para quedarnos sólo con él en el selector.
const YAMBO_CATALOG_SELECT_ID = 'yammbo';

/**
 * Complementos que pone y quita el plan, no el usuario.
 *
 * No se comparten: la URL del premium es un token de esta cuenta, y el diálogo
 * de compartir la repartía con un clic. Tampoco se desinstalan a mano: la
 * política los reinstala en el siguiente cambio de estado, así que el botón
 * parecería roto.
 */
function yamboIsManagedAddon(addon) {
    const id = addon && addon.manifest && addon.manifest.id;
    return typeof id === 'string' && YAMBO_MANAGED_IDS.indexOf(id) !== -1;
}

// Contenido propio (/extras/): se ve gratis, sin plan. Los ids del catálogo general no entran.
const yamboIsFree = (id) => typeof id === 'string' && /^extras:(yt|archive):/.test(id);

module.exports = {
    yamboIsFree,
    YAMBO_PREMIUM_ID,
    YAMBO_CATALOG_ID,
    YAMBO_IPTV_ID,
    YAMBO_EXTRAS_ID,
    YAMBO_CATALOG_SELECT_ID,
    YAMBO_MANAGED_IDS,
    yamboIsManagedAddon,
};
