const endpoints = {
  youtube: 'https://www.googleapis.com/youtube/v3/videos',
  spotify: 'https://api.spotify.com/v1/me/tracks',
  apple: 'https://api.music.apple.com/v1/me/library/songs',
  deezer: 'https://api.deezer.com/user/me/tracks'
};
function normalize(provider, item) {
  if (provider === 'youtube') {
    const s = item.snippet;
    if (s?.categoryId !== '10' || s.liveBroadcastContent === 'upcoming') return;
    const parts = s.title.split(/\s+[-–—]\s+/);
    const artist = parts.length > 1 ? parts.shift() : s.channelTitle?.replace(/ - Topic$/, '');
    return { id:item.id, title:parts.join(' - ').replace(/\s*[(\[]official (music )?(video|audio)[)\]]$/i,''), artist };
  }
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
  const seen = new Map();
  let cursor = '';
  for (let page=0;page<4;page++) {
    const url = new URL(endpoints[provider]);
    const headers = {};
    if (provider === 'deezer') url.searchParams.set('access_token',token);
    else headers.Authorization = 'Bearer '+(provider === 'apple' ? developer : token);
    if (provider === 'apple') headers['Music-User-Token'] = token;
    if (provider === 'youtube') {
      url.searchParams.set('part','snippet');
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
    for (const item of rows) {
      const track = item && normalize(provider,item);
      if (track?.id && track.title && track.artist) seen.set(track.id,track);
    }
    cursor = provider==='youtube' ? data.nextPageToken : data.next;
    if (!cursor) break;
  }
  return {tracks:[...seen.values()],limited:Boolean(cursor)};
}
module.exports = {readLibrary};
