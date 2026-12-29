// Yammbo TV: build a player hash for a live channel without going through the core

type LiveChannelStream = {
    url: string,
    name?: string,
    description?: string,
};

type LiveChannel = {
    id: string,
    name: string,
    logo?: string,
    description?: string,
    stream: LiveChannelStream,
};

type LiveChannelsRelated = {
    catalog: { id: string, name: string },
    channels: LiveChannel[],
};

// The core expects base64(zlib(JSON)) in the stream segment; CompressionStream 'deflate' emits zlib format
const encodeStream = async (stream: LiveChannelStream): Promise<string> => {
    const compressed = new Response(new Blob([JSON.stringify(stream)]).stream().pipeThrough(new CompressionStream('deflate')));
    const bytes = new Uint8Array(await compressed.arrayBuffer());
    let binary = '';
    bytes.forEach((byte) => {
        binary += String.fromCharCode(byte);
    });
    return btoa(binary);
};

type PlayerTarget = {
    stream: LiveChannelStream,
    manifestUrl: string,
    type: string,
    id: string,
    videoId: string,
};

const buildPlayerHash = async ({ stream, manifestUrl, type, id, videoId }: PlayerTarget): Promise<string> => {
    const transportUrl = encodeURIComponent(manifestUrl);
    const encoded = encodeURIComponent(await encodeStream(stream));
    return `#/player/${encoded}/${transportUrl}/${transportUrl}/${type}/${encodeURIComponent(id)}/${encodeURIComponent(videoId)}`;
};

const buildLiveChannelPlayerHash = (channel: LiveChannel): Promise<string> => buildPlayerHash({
    stream: channel.stream,
    manifestUrl: `${window.location.origin}/iptv/manifest.json`,
    type: 'tv',
    id: channel.id,
    videoId: channel.id,
});

export type { LiveChannel, LiveChannelsRelated };
export { buildPlayerHash, buildLiveChannelPlayerHash };
