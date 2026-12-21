const key = s => (s || '').normalize('NFC').toLowerCase().trim().replace(/\s+/g,' ');
function resolveRecording(track, items) {
  if(!track?.artist?.trim()||!track?.title?.trim()||!Array.isArray(items))return null;
  const possible = [...new Map(items.filter(x => x?.id && key(x.title) === key(track.title)
    && x['artist-credit']?.some(c => key(c.artist?.name || c.name) === key(track.artist) || key(c.name) === key(track.artist))).map(x=>[x.id,x])).values()];
  if (possible.length === 1) return possible[0];
  const byAlbum = possible.filter(x => track.album && x.releases?.some(r => key(r.title) === key(track.album)));
  return byAlbum.length === 1 ? byAlbum[0] : null;
}
module.exports = {resolveRecording};
