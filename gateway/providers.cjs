const endpoints = {
  youtube: 'https://www.googleapis.com/youtube/v3/videos',
  spotify: 'https://api.spotify.com/v1/me/tracks',
  apple: 'https://api.music.apple.com/v1/me/library/songs',
  deezer: 'https://api.deezer.com/user/me/tracks'
};
function youtubeTrack(item) {
  const s = item?.snippet;
  if (s?.categoryId !== '10' || typeof s.title !== 'string' ||
      ['live','upcoming'].includes(s.liveBroadcastContent)) return;
  const clean = text => text.normalize('NFC').replace(/\s+/g, ' ').trim();
  const title = clean(s.title);
  const topic = typeof s.channelTitle === 'string' && clean(s.channelTitle).match(/^(.+?)\s+-\s+Topic$/i);
  const pair = title.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  // Topic channels already name the artist. A dash may be part of the song.
  const artist = topic ? topic[1] : pair?.[1];
  if (!artist) return;
  const prefixMatches = pair && pair[1].toLowerCase() === artist.toLowerCase();
  const song = (prefixMatches ? pair[2] : title)
    .replace(/(?:\s*[(\[](?:(?:official\s+)?(?:music video|video|audio|lyric video|lyrics)|(?:vídeo|clipe|áudio) oficial|hd|4k)[)\]])+$/iu, '')
    .trim();
  if (!song || !/[\p{L}\p{N}]/u.test(song)) return;
  return {id:item.id, title:song, artist};
}
function normalize(provider, item) {
  if (provider === 'youtube') return youtubeTrack(item);
  if (provider === 'apple') {
    const a = item.attributes;
    if (a) return {id:item.id,title:a.name,artist:a.artistName,album:a.albumName};
  }
  if (provider === 'spotify') {
    const t = item.track;
    if (t && !t.is_local && t.type === 'track')
      return {id:t.id,title:t.name,artist:t.artists?.[0]?.name,album:t.album?.name};
  }
  if (provider === 'deezer')
    return {id:item.id,title:item.title,artist:item.artist?.name,album:item.album?.title};
}
async function readLibrary(provider, token, developer, request = fetch) {
  if (!Object.hasOwn(endpoints,provider) || !token) throw Error('authorization');
  const seen = new Map(), pageTokens = new Set();
  const label = v => typeof v === 'string' && v.trim().length <= 300 ? v.trim() : '';
  let cursor = '';
  for (let page=0;page<4;page++) {
    const url = new URL(endpoints[provider]);
    const headers = {};
    if (provider === 'deezer') url.searchParams.set('access_token',token);
    else headers.Authorization = 'Bearer '+(provider === 'apple' ? developer : token);
    if (provider === 'apple') headers['Music-User-Token'] = token;
    if (provider === 'youtube') {
      url.searchParams.set('part','snippet');
      url.searchParams.set('fields','nextPageToken,items(id,snippet(title,channelTitle,categoryId,liveBroadcastContent))');
      url.searchParams.set('myRating','like');
      url.searchParams.set('maxResults','50');
      if (cursor) url.searchParams.set('pageToken',cursor);
    } else {
      url.searchParams.set('limit','50');
      url.searchParams.set(provider==='deezer'?'index':'offset',String(page*50));
    }
    const response = await request(url,{headers,redirect:'error',signal:AbortSignal.timeout(8000)});
    if (!response.ok) throw Error('provider '+response.status);
    const data = await response.json();
    const rows = data.items ?? data.data;
    if (data.error || !Array.isArray(rows)) throw Error('provider data');
    for (const item of rows.slice(0,50)) {
      const track = item && normalize(provider,item);
      if (!track) continue;
      const id = track.id;
      if (!((typeof id === 'string' && id.length > 0 && id.length <= 256) ||
        (Number.isSafeInteger(id) && id > 0))) continue;
      const title=label(track.title),artist=label(track.artist),album=label(track.album);
      if (!title || !artist) continue;
      seen.set(String(id),{id,title,artist,...(album?{album}:{})});
    }
    cursor = provider==='youtube' ? data.nextPageToken : data.next;
    if (!cursor) break;
    // An invalid or repeated YouTube token cannot advance the pagination.
    if (provider === 'youtube') {
      if (typeof cursor !== 'string' || cursor.length > 2048 || pageTokens.has(cursor)) break;
      pageTokens.add(cursor);
    }
  }
  return {tracks:[...seen.values()],limited:Boolean(cursor)};
}
module.exports = {readLibrary};
