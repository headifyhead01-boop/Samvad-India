// Collects the news and keeps one file per day. Used by server.js (this computer) and build.js (online).
const fs = require('fs');
const path = require('path');
const FEEDS = require('./feeds');
const { loadVideos } = require('./youtube');
const { parseFeed, group, rank, day } = require('./news');

const DATA = path.join(__dirname, 'data');
const VIDEOS = path.join(DATA, 'videos.json');
const KEEP_DAYS = 30, HOUR = 3600e3;

fs.mkdirSync(DATA, { recursive: true });
const days = new Map(); // 'YYYY-MM-DD' -> Map(id -> story)
for (const f of fs.readdirSync(DATA)) {
  if (!/^\d{4}-\d\d-\d\d\.json$/.test(f)) continue;
  try {
    const list = JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
    days.set(f.slice(0, 10), new Map(list.map(s => [s.id, s])));
  } catch (e) { console.error(`Skipping unreadable ${f}: ${e.message}`); }
}
let videos = [];
try { videos = JSON.parse(fs.readFileSync(VIDEOS, 'utf8')); } catch {}

let updated = 0, failed = [], running = null, cache = new Map();

async function pullVideos() {
  try {
    videos = await loadVideos(videos);
    fs.writeFileSync(VIDEOS, JSON.stringify(videos));
  } catch (e) { console.error('YouTube: ' + e.message); } // keep showing the last known videos
}

async function load(feed) {
  const res = await fetch(feed.url, {
    signal: AbortSignal.timeout(15000),
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; NewsReader/1.0)', accept: '*/*' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const stories = parseFeed(await res.text(), feed);
  if (!stories.length) throw new Error('no stories in feed');
  return stories;
}

async function pull() {
  const gotVideos = pullVideos();
  const results = await Promise.allSettled(FEEDS.map(load));
  const oldest = day(Date.now() - KEEP_DAYS * 24 * HOUR);
  const changed = new Set();
  const bad = [];
  results.forEach((r, i) => {
    if (r.status === 'rejected') {
      bad.push(FEEDS[i].source);
      return console.error(`${FEEDS[i].source} (${FEEDS[i].section}): ${r.reason.message}`);
    }
    for (const s of r.value) {
      const d = day(s.time);
      if (d < oldest) continue;
      if (!days.has(d)) days.set(d, new Map());
      const old = days.get(d).get(s.id);
      if (old && old.title === s.title && old.summary === s.summary && old.image === s.image) continue;
      days.get(d).set(s.id, old ? { ...s, section: old.section } : s);
      changed.add(d);
    }
  });
  await gotVideos;
  failed = [...new Set(bad)];
  if (bad.length < FEEDS.length) updated = Date.now();
  for (const d of changed) {
    const file = path.join(DATA, d + '.json');
    fs.writeFileSync(file + '.tmp', JSON.stringify([...days.get(d).values()]));
    fs.renameSync(file + '.tmp', file);
  }
  for (const d of days.keys()) if (d < oldest) { days.delete(d); fs.rmSync(path.join(DATA, d + '.json'), { force: true }); }
  cache = new Map();
  console.log(`${new Date().toLocaleTimeString()} pulled ${FEEDS.length - bad.length}/${FEEDS.length} feeds, ${days.get(day(Date.now()))?.size ?? 0} stories today`);
}
const refresh = () => (running ??= pull().finally(() => { running = null; }));

const today = () => day(Date.now());
const dayList = () => [...days].filter(([d, m]) => d === today() || m.size >= 20).map(([d]) => d).sort().reverse();

// Everything the page needs for one day, as JSON text. Null when nothing was saved for it.
function edition(date = today()) {
  const now = Date.now(), t = today();
  if (date !== t && !days.has(date)) return null;
  const key = `${date}/${t}`;
  if (cache.has(key)) return cache.get(key);
  let list = [...(days.get(date)?.values() ?? [])];
  // Just after midnight there is little news yet, so fill up from the last 24 hours.
  const topUp = date === t && list.length < 60;
  if (topUp) list = [...days.values()].flatMap(m => [...m.values()]).filter(s => now - s.time < 24 * HOUR);
  const end = date === t ? now : Date.parse(date + 'T23:59:59+05:30');
  const body = JSON.stringify({
    date, today: t, topUp, updated, failed, total: list.length, days: dayList(),
    stories: rank(group(list), end), videos,
  });
  cache.set(key, body);
  return body;
}

module.exports = { refresh, edition, dayList, lastUpdate: () => updated };
