# Yammbo TV web player

Yammbo fork of Stremio Web, served at `yammbo.tv/app` (and `tv.yammbo.com/app`
for installed APKs). The backend lives in `yammbocom/tv.yammbo.com`.

## Yammbo-specific behavior

- **Managed addons**: catalog, IPTV and extras are installed automatically;
  the tokenized Premium stream addon follows the subscription state.
- `/extras` (Cloudflare Worker): official YouTube catalogs, Archive.org
  classics, legal free-service links and fallback stream providers.
- **Playback guard**: probes the provider and its CDNs from the browser. On
  failure it shows a full-area notice explaining VPN/mobile data and a retry
  button; the iframe and probe reload on retry.
- **Real playback telemetry**: a session starts only on the provider's
  documented `mm:time` event; `mm:ended` stops it. `embed_blocked` errors are
  reported when the network blocks the provider.
- **YouTube**: `youtube-nocookie.com` embeds, `hl=es`, captions on, free
  streams bypass the Premium paywall.
- **History**: hash navigation without stacking entries; back button restores
  the parent route.
- **PWA**: iOS safe areas, install prompt, stale service-worker invalidation.

## Build / deploy

Production builds are done on the deploy host from `/home/tv/stremio-web-src`:

```bash
/root/bin/ai-promote bundle stremio
```

It compiles, copies a new hashed folder into `public/app`, swaps `index.html`
last and runs `verify-site`/`tv-public-check`/`player-gate`. Never run
`pnpm build` by hand for production.

Key files:

- `src/routes/Player/Player.js` — embed guard, retry, telemetry, YouTube/free
- `src/common/yamboPaywall.js` — paywall/blocked notices
- `src/App/App.js` — managed addon policy
- `src/common/yamboAddons.js` — managed addon IDs

## Known limits

- Embed playback is cross-origin: the app cannot read the player DOM.
- HLS fallback streams rely on the extras Worker proxy for required headers.
- YouTube availability/captions depend on each video and region.

---

## Upstream Stremio

Stremio is a modern media center that's a one-stop solution for your video entertainment. You discover, watch and organize video content from easy to install addons.

## Build

### Prerequisites

* Node.js 12 or higher
* [pnpm](https://pnpm.io/installation) 10 or higher

### Install dependencies

```bash
pnpm install
```

### Start development server

```bash
pnpm start
```

### Production build

```bash
pnpm run build
```

### Run with Docker

```bash
docker build -t stremio-web .
docker run -p 8080:8080 stremio-web
```

## Screenshots

### Board

![Board](/assets/screenshots/board.png)

### Discover

![Discover](/assets/screenshots/discover.png)

### Meta Details

![Meta Details](/assets/screenshots/metadetails.png)

## License

Stremio is copyright 2017-2023 Smart code and available under GPLv2 license. See the [LICENSE](/LICENSE.md) file in the project for more information.
