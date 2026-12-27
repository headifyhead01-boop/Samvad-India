// Turning RSS into clean, grouped stories. Pure functions only.
const crypto = require('crypto');
const { favoured, BOOST, LIMIT } = require('./editorial');

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', eacute: 'é', pound: '£', euro: '€' };
const point = n => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '');
const decode = s => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (m, hex, dec, name) =>
  hex ? point(parseInt(hex, 16)) : dec ? point(+dec) : NAMED[name] ?? m);
const raw = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
const text = s => decode(decode(raw(s)).replace(/<\/p>|<br\s*\/?>/gi, ' ').replace(/<\/?[a-z][^>]*>/gi, '')).replace(/\s+/g, ' ').trim();
const tag = (xml, name) => xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))?.[1] ?? '';

function clip(s, max) {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:.–—-]+$/, '') + '…';
}

function httpUrl(s) {
  try {
    const u = new URL(s);
    if (u.protocol === 'http:') u.protocol = 'https:';
    return u.protocol === 'https:' ? u.href : '';
  } catch { return ''; }
}

function image(item) {
  let best = '', width = -1;
  for (const [el] of item.matchAll(/<(?:media:content|media:thumbnail|enclosure)\b[^>]*>/gi)) {
    if (/(?:medium|type)="(?:video|audio)/i.test(el)) continue;
    const w = +(el.match(/\bwidth="(\d+)/)?.[1] ?? 0);
    const url = el.match(/\burl="([^"]+)"/)?.[1];
    if (url && w > width) { best = url; width = w; }
  }
  if (!best) best = decode(raw(tag(item, 'description'))).match(/<img[^>]+src="([^"]+)"/i)?.[1] ?? '';
  // The BBC feed links a tiny thumbnail; the same address serves a larger one.
  return httpUrl(decode(best)).replace(/(ichef\.bbci\.co\.uk\/ace\/(?:standard|ws))\/240\//, '$1/800/');
}

const SKIP = /राशिफल|राशि वाल|पंचांग|शुभ मुहूर्त|लॉटरी|horoscope|coupon/i;
const SKIP_PATH = /^(lifestyle|life-style|religion|dharma|spirituality|astro|astrology|jyotish|health|food|recipes?|photos?|photo-gallery|web-stories|visualstories|lifeline|faith|cartoon|zara-hatke)$/;
const PATHS = [
  ['world', /^(world|world-news|international)$/], ['sport', /^(sports?|cricket|khel)$/],
  ['business', /^(business|business-news|utility-news|share-market|personal-finance|auto)$/], ['tech', /^(tech|technology|gadgets|mobiles)$/],
  ['culture', /^(entertainment|bollywood|hollywood|bhojpuri-cinema|web-series|movies|cinema|television|filmy)$/],
  ['india', /^(india|india-news|national|nation|elections?|crime|cities|city)$/],
];
// Used only when a mixed feed gives no hint in the address.
const ABROAD = /अमेरिका|ट्रंप|ईरान|इसराइल|इजरायल|इज़राइल|हिज़्बुल्लाह|हिजबुल्लाह|ग़ज़ा|गाजा|लेबनान|रूस|यूक्रेन|पुतिन|चीन|पाकिस्तान|बांग्लादेश|शेख़? हसीना|नेपाल|श्रीलंका|ब्रिटेन|सर्बिया|तुर्की|सऊदी|कनाडा|जापान|अफ़?ग़?ग?ानिस्तान/;

function sectionOf(url, feedSection, title) {
  const parts = new URL(url).pathname.split('/').slice(1, 5);
  if (parts.some(p => SKIP_PATH.test(p))) return '';
  if (feedSection !== 'mix' && feedSection !== 'india') return feedSection;
  for (const p of parts) for (const [section, re] of PATHS) if (re.test(p)) return section;
  if (feedSection === 'india') return 'india';
  return ABROAD.test(title.normalize('NFC')) && !/भारत|मोदी/.test(title) ? 'world' : 'india';
}

function parseFeed(xml, feed, now = Date.now()) {
  const stories = [];
  for (const [, item] of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)) {
    const title = text(tag(item, 'title')).replace(/:(?=[\u0900-\u097f‘'"])/g, ': ');
    const url = httpUrl(decode(raw(tag(item, 'link'))).trim());
    const time = Date.parse(text(tag(item, 'pubDate')));
    if (!title || !url || !time || SKIP.test(title)) continue;
    const section = sectionOf(url, feed.section, title);
    if (!section) continue;
    const link = new URL(url);
    link.hash = '';
    const summary = clip(text(tag(item, 'description')).replace(/\s*Continue reading\.*…?$/i, ''), 260);
    stories.push({
      id: crypto.createHash('sha1').update(link.origin + link.pathname).digest('hex').slice(0, 12),
      title, url: link.href, summary: summary === title ? '' : summary, image: image(item),
      time: Math.min(time, now), source: feed.source, section,
    });
  }
  return stories;
}

// Calendar day in India, as YYYY-MM-DD.
const day = ms => new Date(ms + 5.5 * 3600e3).toISOString().slice(0, 10);

const STOP = new Set(`और का के की को से में पर ने है हैं था थी थे हो गया गई गए कर करने किया किए करेंगे करें कहा कही बोले बोली लिए लेकर साथ बाद पहले अब तक भी ही नहीं कोई किसी कुछ क्या क्यों कैसे कौन कब कहां जब तो यह ये वह वो वे इस उस इन उन इसे उसे अपने अपनी अपना एक दो तीन जो जिस रहा रही रहे होगा होगी होंगे सकते सकता सकती दिया दिए दी लिया लगा लगे बड़ा बड़ी बड़े आज कल दिन साल खबर खबरें लाइव वीडियो बताया बताई जानें जानिए देखें हुआ हुई हुए वाले वाली वाला मिली मिला मिले आया आई आए सामने भारत मौत मौतें हादसा हादसे भीषण सड़क लोग लोगों चार पांच छह पुलिस गिरफ्तार हत्या मामला मामले घायल दावा विवाद live video news updates`.split(/\s+/).map(plain));
// Papers spell the same word with and without dots and joiners, so compare a plain form.
function plain(s) { return s.normalize('NFC').toLowerCase().replace(/[\u093c\u200c\u200d]/g, '').replace(/\u0901/g, '\u0902'); }
const words = title => new Set((plain(title).match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).filter(w => w.length > 2 && !STOP.has(w)));

// Group reports of the same event by different publishers into one story.
function group(stories) {
  const groups = [];
  for (const s of [...stories].sort((a, b) => b.time - a.time)) {
    const w = words(s.title);
    const match = groups.find(g => {
      // Must match at least half the group, so unrelated events cannot chain together.
      return g.sets.filter(o => {
        let shared = 0;
        for (const x of w) if (o.has(x)) shared++;
        return shared >= 3 && shared / Math.min(w.size, o.size) >= 0.5;
      }).length * 2 >= g.sets.length;
    });
    if (match) { match.items.push(s); match.sets.push(w); } else groups.push({ items: [s], sets: [w] });
  }
  return groups.map(({ items }) => {
    const lead = items.find(i => i.image && i.summary) ?? items.find(i => i.image) ?? items[0];
    const seen = new Set([lead.source]);
    const also = items.filter(i => !seen.has(i.source) && seen.add(i.source))
      .map(({ source, title, url, time }) => ({ source, title, url, time }));
    return { ...lead, also };
  });
}

// Bigger stories first: how many publishers carry it, then how fresh it is.
function rank(stories, now) {
  const score = s => Math.min(s.also.length, 5) * 3 - (now - s.time) / 3600e3 * 0.35
    + (s.image ? 3 : 0) + (s.summary ? 0.5 : 0) + (s.section === 'india' ? 2 : s.section === 'world' ? 1 : 0);
  const byScore = (a, b) => b.score - a.score;
  const list = stories.map(s => ({ ...s, score: +score(s).toFixed(2) })).sort(byScore);
  list.filter(favoured).slice(0, LIMIT).forEach(s => { s.score = +(s.score + BOOST).toFixed(2); });
  return list.sort(byScore);
}

module.exports = { parseFeed, group, rank, day, text, tag };
