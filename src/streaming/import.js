const {key, resolveRecording, metadata} = require('./resolve');

function wait(ms, signal) {
  return new Promise(resolve => {
    if (signal.aborted) return resolve();
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    }
    signal.addEventListener('abort', done, {once:true});
  });
}

async function identify(rows, {lookup, signal, progress, pause = wait}) {
  const groups = new Map();
  const result = rows.map(row => ({...row}));
  for (const row of result) {
    if (row.state && row.state !== 'failed') continue;
    const q = key(row.title), artist = key(row.artist);
    if (!q || q.length > 100 || !artist || artist.length > 100 || !/[\p{L}\p{N}]/u.test(q)) {
      row.state = 'unmatched';
      continue;
    }
    const id = JSON.stringify([q,artist]);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(row);
  }
  let done = 0, failures = 0;
  for (const batch of groups.values()) {
    if (signal.aborted) return;
    const {title:q, artist} = batch[0];
    let items, stop = false;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await lookup({kind:'recording', q, artist}, signal);
        if (signal.aborted) return;
        if (response.ok) {
          const data = await response.json();
          if (!Array.isArray(data.items)) throw Error('invalid response');
          items = data.items;
          break;
        }
        if ([401,403].includes(response.status)) stop = true;
        if (response.status !== 429 && response.status < 500) break;
      } catch {
        if (signal.aborted) return;
      }
      if (!attempt) await pause(1800,signal);
      if (signal.aborted) return;
    }
    if (signal.aborted) return;
    failures = items ? 0 : failures + 1;
    for (const row of batch) {
      const hit = resolveRecording(row, items);
      if (hit) Object.assign(row, metadata(row,hit));
      row.state = hit ? 'matched' : items ? 'unmatched' : 'failed';
    }
    done++;
    if (stop || failures >= 3) {
      for (const row of result) if (!row.state) row.state = 'failed';
      break;
    }
    if (done < groups.size) progress(result.map(row => ({...row})), done, groups.size);
  }
  return result;
}
module.exports = {identify};
