const key = s => typeof s === 'string' ? s.normalize('NFC').toLowerCase().trim().replace(/\s+/g,' ') : '';
const list = value => Array.isArray(value) ? value : [];

function credits(item) {
  return list(item['artist-credit']).filter(c => c?.name || c?.artist?.name);
}
function matchesArtist(item, artist) {
  const people = credits(item);
  return people.some(c => [c.name,c.artist?.name].some(name => key(name) === artist)) ||
    key(people.map(c => (c.name || c.artist.name) + (c.joinphrase || '')).join('')) === artist;
}
function resolveRecording(track, items) {
  const artist = key(track?.artist), title = key(track?.title), album = key(track?.album);
  if (!artist || !title) return null;
  const possible = new Map();
  for (const item of list(items)) {
    if (!key(item?.id) || key(item.title) !== title || !matchesArtist(item, artist)) continue;
    if (album && !list(item.releases).some(r => key(r?.title) === album)) continue;
    possible.set(item.id, item);
  }
  return possible.size === 1 ? possible.values().next().value : null;
}

// Tags are free text. Only display recognized musical styles or explicit genres.
const styles = new Set(['house','deep house','soulful house','tech house','techno','electronic',
  'disco','funk','soul','jazz','rock','pop','hip hop','hip-hop','r&b','samba','mpb','bossa nova',
  'sertanejo','pagode','forró','reggae','classical','metal','blues','indie rock','hard rock']);
function metadata(track, hit) {
  const people = credits(hit).map(c => c.name || c.artist.name);
  const releases = new Map(list(hit.releases).filter(r => key(r?.title)).map(r => [key(r.title), r.title]));
  const names = new Set();
  for (const genre of list(hit.genres)) if (key(genre?.name) && genre.count !== 0 && !(genre.count < 0)) names.add(key(genre.name));
  for (const tag of list(hit.tags)) if (styles.has(key(tag?.name)) && tag.count > 0) names.add(key(tag.name));
  return {...track, mbid:hit.id, title:hit.title, artist:people.join(', ') || track.artist,
    album:track.album || (releases.size === 1 ? releases.values().next().value : undefined),
    genres:[...names].slice(0,5)};
}
module.exports = {resolveRecording,metadata,key};
