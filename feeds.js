// News sources, all in Hindi. Add or remove a line to change what the site pulls.
// Sections: india, world, business, sport, tech, culture
// 'mix' is for feeds that carry everything: the section is worked out per story.
const lh = s => `https://api.livehindustan.com/feeds/rss/${s}/rssfeed.xml`;
const n18 = s => `https://hindi.news18.com/commonfeeds/v1/hin/rss/${s}/${s}.xml`;
const au = s => `https://www.amarujala.com/rss/${s}.xml`;
const db = n => `https://www.bhaskar.com/rss-v1--category-${n}.xml`;
const abp = s => `https://www.abplive.com/${s}/feed`;

module.exports = [
  ['बीबीसी हिंदी', 'mix', 'https://feeds.bbci.co.uk/hindi/rss.xml'],
  ['एनडीटीवी इंडिया', 'mix', 'https://feeds.feedburner.com/ndtvkhabar-latest'],
  ['आज तक', 'mix', 'https://www.aajtak.in/rssfeeds/?id=home'],

  ['लाइव हिंदुस्तान', 'india', lh('national')],
  ['लाइव हिंदुस्तान', 'world', lh('international')],
  ['लाइव हिंदुस्तान', 'business', lh('business')],
  ['लाइव हिंदुस्तान', 'sport', lh('cricket')],
  ['लाइव हिंदुस्तान', 'tech', lh('gadgets')],
  ['लाइव हिंदुस्तान', 'culture', lh('entertainment')],

  ['न्यूज़18 हिंदी', 'india', n18('nation')],
  ['न्यूज़18 हिंदी', 'world', n18('world')],
  ['न्यूज़18 हिंदी', 'business', n18('business')],
  ['न्यूज़18 हिंदी', 'sport', n18('sports')],
  ['न्यूज़18 हिंदी', 'tech', n18('tech')],
  ['न्यूज़18 हिंदी', 'culture', n18('entertainment')],

  ['अमर उजाला', 'india', au('india-news')],
  ['अमर उजाला', 'world', au('world-news')],
  ['अमर उजाला', 'business', au('business')],
  ['अमर उजाला', 'sport', au('sports')],
  ['अमर उजाला', 'sport', au('cricket')],
  ['अमर उजाला', 'tech', au('technology')],
  ['अमर उजाला', 'culture', au('entertainment')],

  ['दैनिक भास्कर', 'india', db(1061)],
  ['दैनिक भास्कर', 'business', db(1051)],
  ['दैनिक भास्कर', 'sport', db(1053)],
  ['दैनिक भास्कर', 'culture', db(3998)],

  ['एबीपी न्यूज़', 'india', abp('news/india')],
  ['एबीपी न्यूज़', 'world', abp('news/world')],
  ['एबीपी न्यूज़', 'business', abp('business')],
  ['एबीपी न्यूज़', 'sport', abp('sports')],
  ['एबीपी न्यूज़', 'tech', abp('technology')],
  ['एबीपी न्यूज़', 'culture', abp('entertainment')],
].map(([source, section, url]) => ({ source, section, url }));
