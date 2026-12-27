// Latest videos from the Samvad India YouTube channel, read from its public feed.
const { text, tag } = require('./news');

const CHANNEL = 'UCk2Hiy5M1GttHuNk3vjtJeg'; // youtube.com/@samvadindianews
const FEED = 'https://www.youtube.com/feeds/videos.xml?channel_id=' + CHANNEL;

// Titles often end in a run of hashtags; keep the sentence, drop the tags.
const cleanTitle = s => s.replace(/[\s,|]*(?:#[^\s#]+[\s,|]*)+$/u, '').replace(/#(?=\S)/g, '').replace(/[\s,|]+$/, '') || s;

function parseVideos(xml) {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
    id: text(tag(e, 'yt:videoId')),
    title: cleanTitle(text(tag(e, 'title'))),
    time: Date.parse(tag(e, 'published')),
    short: /href="https:\/\/www\.youtube\.com\/shorts\//.test(e),
  })).filter(v => /^[\w-]{11}$/.test(v.id) && v.title && v.time).sort((a, b) => b.time - a.time);
}

async function loadVideos(known = []) {
  const signal = () => AbortSignal.timeout(15000);
  const res = await fetch(FEED, { signal: signal() });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const videos = parseVideos(await res.text());
  if (!videos.length) throw new Error('no videos in feed');
  // Not every video has the large picture, so check once per new video.
  await Promise.all(videos.map(async v => {
    const old = known.find(k => k.id === v.id);
    v.big = old?.big || await fetch(`https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg`, { method: 'HEAD', signal: signal() }).then(r => r.ok, () => false);
  }));
  return videos;
}

module.exports = { loadVideos, parseVideos };
