const SECTIONS = { india: 'देश', world: 'दुनिया', business: 'कारोबार', sport: 'खेल', tech: 'टेक्नोलॉजी', culture: 'मनोरंजन' };
const NAV = { home: 'आज', videos: 'वीडियो', ...SECTIONS, saved: 'सेव की गई' };
const CHANNEL = 'https://www.youtube.com/@samvadindianews';
const PAGE = 24, POLL = 3 * 60e3;

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const fmt = (ms, o) => new Intl.DateTimeFormat('hi-IN', { timeZone: 'Asia/Kolkata', ...o }).format(ms);
const hourOf = ms => new Date(ms + 5.5 * 3600e3).getUTCHours();
const hourName = h => `${h < 4 ? 'रात' : h < 12 ? 'सुबह' : h < 16 ? 'दोपहर' : h < 20 ? 'शाम' : 'रात'} ${h % 12 || 12}`;
const stories = n => `${n} ${n === 1 ? 'ख़बर' : 'ख़बरें'}`;

let news = null, pending = null, date = '', view = 'home', query = '', shown = PAGE, hour = null, failedLoad = false;
let saved = [];
try { const v = JSON.parse(localStorage.getItem('samvad-saved')); if (Array.isArray(v)) saved = v; } catch {}

function ago(ms) {
  const min = Math.max(0, Math.round((Date.now() - ms) / 60e3));
  if (min < 1) return 'अभी-अभी';
  if (min < 60) return `${min} मिनट पहले`;
  if (min < 12 * 60) return `${Math.round(min / 60)} घंटे पहले`;
  return fmt(ms, { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
}
const picture = (s, eager) => s.image
  ? `<div class="pic" data-s="${esc(s.section)}"><img src="${esc(s.image)}" alt="" referrerpolicy="no-referrer" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}></div>`
  : `<div class="pic none" aria-hidden="true">${SECTIONS[s.section] ?? ''}</div>`;

const card = (s, cls = '') => `<article class="card ${cls}">${picture(s, cls === 'big')}
  <h3><button data-id="${esc(s.id)}">${esc(s.title)}</button></h3>
  ${s.summary ? `<p>${esc(s.summary)}</p>` : ''}
  <div class="meta"><b>${esc(s.source)}</b><span>${ago(s.time)}</span>${s.also.length ? `<span class="more">${s.also.length} और स्रोत</span>` : ''}</div>
</article>`;
const videoCard = (v, big) => `<article class="card ${big ? 'big' : ''}"><div class="pic play"><img src="https://i.ytimg.com/vi/${esc(v.id)}/${big && v.big ? 'maxresdefault' : 'hqdefault'}.jpg" alt="" loading="lazy"></div>
  <h3><button data-video="${esc(v.id)}">${esc(v.title)}</button></h3>
  <div class="meta"><span>${ago(v.time)}</span>${v.short ? '<span>शॉर्ट</span>' : ''}</div></article>`;
const subscribe = `<a class="sub" href="${CHANNEL}?sub_confirmation=1" target="_blank" rel="noopener noreferrer">सब्सक्राइब करें</a>`;

const cards = list => list.map(s => card(s)).join('');

// A full-width coloured section. Its colours come from data-k in style.css.
const band = (k, title, links, body) => `<section class="band" data-k="${k}"><div class="wrap"><div class="head"><h2 class="tag">${title}</h2>${links}</div>${body}</div></section>`;

function home() {
  const all = news.stories, used = new Set();
  const take = (n, test) => {
    const out = all.filter(s => !used.has(s.id) && test(s)).slice(0, n);
    out.forEach(s => used.add(s.id));
    return out;
  };
  const [lead] = take(1, s => s.image && s.summary && (s.section === 'india' || s.section === 'world'));
  const channel = news.videos?.length ? band('videos', 'संवाद इंडिया वीडियो', subscribe + '<a href="#videos">सभी वीडियो</a>',
    `<div class="lead">${videoCard(news.videos[0], true)}<div class="side">${news.videos.slice(1, 5).map(v => videoCard(v)).join('')}</div></div>`) : '';
  const side = take(4, s => s.section === 'india' || s.section === 'world');
  const all4 = k => `<a href="#${k}">सभी ख़बरें</a>`;
  const block = (k, n, layout, links = '') => {
    const list = take(n, s => s.section === k);
    return list.length ? band(k, SECTIONS[k], links + all4(k), `<div class="${layout}">${cards(list)}</div>`) : '';
  };
  const arrows = '<button data-move="-1" aria-label="पीछे">‹</button><button data-move="1" aria-label="आगे">›</button>';
  return `<h1 class="hide">आज की ताज़ा ख़बरें, देश और दुनिया से</h1>
    <div class="wrap top"><div class="lead">${lead ? card(lead, 'big') : ''}<div class="side">${cards(side)}</div></div></div>
    ${channel}${block('india', 9, 'grid mosaic')}${hours()}${block('world', 10, 'strip', arrows)}
    ${block('business', 8, 'list')}${block('sport', 5, 'grid mosaic')}${block('tech', 4, 'grid')}${block('culture', 4, 'posters')}`;
}

const dayStories = () => news.stories.filter(s => fmt(s.time, { day: 'numeric' }) === fmt(Date.parse(news.date + 'T12:00:00+05:30'), { day: 'numeric' }));

function hours() {
  const counts = Array(24).fill(0);
  dayStories().forEach(s => counts[hourOf(s.time)]++);
  const max = Math.max(...counts);
  if (!max) return '';
  if (hour === null || !counts[hour]) hour = counts.findLastIndex(n => n > 0);
  return `<div class="wrap gap"><section class="hours"><div class="head"><h2>घंटे-दर-घंटे</h2><span>कोई घंटा चुनें और देखें तब क्या ख़बरें आईं</span></div>
    <div class="bars">${counts.map((n, h) => `<button data-hour="${h}" aria-pressed="${h === hour}" aria-label="${hourName(h)} बजे, ${stories(n)}" title="${hourName(h)} बजे: ${stories(n)}" ${n ? '' : 'disabled'}><i style="height:${n / max * 100}px"></i><small>${h % 6 ? '' : hourName(h)}</small></button>`).join('')}</div>
    <div id="hour">${hourList()}</div></section></div>`;
}
const hourList = () => cards(dayStories().filter(s => hourOf(s.time) === hour).slice(0, 6));

function listing(title, list, none) {
  const head = `<div class="head"><h1 class="tag">${title}</h1><span>${stories(list.length)}</span></div>`;
  if (!list.length) return head + `<p class="empty">${none}</p>`;
  return head + `<div class="grid">${cards(list.slice(0, shown))}</div>`
    + (list.length > shown ? '<button class="load" id="load">और ख़बरें दिखाएं</button>' : '');
}

function renderNav() {
  $('nav').innerHTML = Object.entries(NAV).map(([k, v]) =>
    `<a href="#${k}" data-k="${k}"${k === view && !query ? ' aria-current="page"' : ''}>${k === 'home' && news && news.date !== news.today ? 'मुख्य ख़बरें' : v}${k === 'saved' && saved.length ? ` (${saved.length})` : ''}</a>`).join('');
}

function render() {
  renderNav();
  if (!news) {
    if (failedLoad) $('main').innerHTML = '<p class="wrap empty">ख़बरें लोड नहीं हो सकीं। देखें कि इंटरनेट चालू है और संवाद इंडिया का सर्वर चल रहा है। <button class="load" id="retry">फिर कोशिश करें</button></p>';
    return;
  }
  $('day').innerHTML = news.days.map(d => `<option value="${d}"${d === news.date ? ' selected' : ''}>${d === news.today ? 'आज, ' : ''}${fmt(Date.parse(d + 'T12:00:00+05:30'), { weekday: d === news.today ? undefined : 'short', day: 'numeric', month: 'long' })}</option>`).join('');
  $('sources').textContent = 'स्रोत: ' + [...new Set(news.stories.flatMap(s => [s.source, ...s.also.map(a => a.source)]))].sort().join(', ');
  status();

  let html;
  if (query) {
    const terms = query.toLowerCase().split(/\s+/);
    const hits = news.stories.filter(s => {
      const hay = [s.title, s.summary, s.source, ...s.also.flatMap(a => [a.title, a.source])].join(' ').toLowerCase();
      return terms.every(t => hay.includes(t));
    });
    html = listing(`“${esc(query)}” के नतीजे`, hits, 'इस दिन की ख़बरों में कुछ नहीं मिला। कम शब्द लिखें या कोई और दिन चुनें।');
  } else if (view === 'home') html = news.stories.length ? home() : '<p class="wrap empty">अभी कोई ख़बर नहीं है। ख़बरें आते ही यहां दिखेंगी।</p>';
  else if (view === 'saved') html = listing(NAV.saved, saved, 'कोई ख़बर खोलें और “सेव करें” दबाएं। वह यहां मिलेगी।');
  else if (view === 'videos') html = `<div class="head"><h1 class="tag">संवाद इंडिया वीडियो</h1>${subscribe}</div>` + (news.videos?.length
    ? `<div class="grid">${news.videos.map(v => videoCard(v)).join('')}</div>` : '<p class="empty">वीडियो अभी नहीं मिल सके। थोड़ी देर बाद देखें।</p>');
  else html = listing(SECTIONS[view], news.stories.filter(s => s.section === view), 'इस सेक्शन में अभी कोई ख़बर नहीं है। थोड़ी देर बाद देखें या कोई और दिन चुनें।');
  $('main').innerHTML = view === 'home' && !query ? html : `<div class="wrap page" data-k="${query ? '' : view}">${html}</div>`;
  animate();
  if (!alertShown) { alertShown = true; setTimeout(showBreaking, 900); }
}

function status() {
  if (!news) return;
  $('status').textContent = news.date !== news.today ? `इस दिन की ${stories(news.total)}`
    : failedLoad ? 'ऑफ़लाइन, पिछली अपडेट दिख रही है' : `${stories(news.total)}, अपडेट ${ago(news.updated)}`;
}

const allIds = n => new Set(n.stories.flatMap(s => [s.url, ...s.also.map(a => a.url)]));

async function load(poll = false) {
  const asked = date;
  try {
    const res = await fetch(asked ? `api/${asked}.json` : `api/latest.json?t=${Math.floor(Date.now() / 60e3)}`);
    if (!res.ok) throw new Error(res.status);
    const next = await res.json();
    if (asked !== date) return; // another day was picked meanwhile
    failedLoad = false;
    if (poll && news && next.date === news.date) {
      // Never move the page under a reader: offer the new stories instead.
      const have = allIds(news);
      const count = [...allIds(next)].filter(u => !have.has(u)).length;
      news.updated = next.updated;
      if (count) {
        pending = next;
        $('fresh').textContent = `${count} नई ${count === 1 ? 'ख़बर' : 'ख़बरें'} देखें`;
        $('fresh').hidden = false;
        showBreaking();
      }
      return status();
    }
    news = next; pending = null; $('fresh').hidden = true;
    render();
  } catch {
    if (asked !== date) return;
    failedLoad = true;
    if (news) status(); else render();
  }
}

/* Breaking news: recent hard news, dropped in from the top one story at a time */
const HARD = /ब्रेकिंग|breaking|live|मौत|हत्या|हादसा|हमला|धमाका|विस्फोट|भूकंप|गिरफ्तार|इस्तीफा|फैसला|(?<![\p{L}\p{M}])आग(?![\p{L}\p{M}])|क्रैश|अलर्ट|चुनाव|नतीजे|शपथ|निधन|बाढ़|तूफान|बर्फबारी/iu;
// Explainers and opinion are not breaking news, however many papers carry them.
const EXPLAINER = /कैसे|क्यों|क्या है|जानें|जानिए|opinion|\?/i;
const BREAK_EACH = 7000;
let alertShown = false, breakAt = 0, breakTimer, breakList = [];
const breakSeen = new Set();
function breaking() {
  const from = pending ?? news;
  if (!from || from.date !== from.today) return [];
  return from.stories.filter(s => ['india', 'world'].includes(s.section) && Date.now() - s.time < 3 * 3600e3
    && (s.also.length || HARD.test(s.title.normalize('NFC'))) && !EXPLAINER.test(s.title)).slice(0, 6).sort((a, b) => b.time - a.time);
}
function showBreaking(again = false) {
  const all = breaking();
  $('alert').hidden = !all.length;
  const list = again === true ? all : all.filter(s => !breakSeen.has(s.id));
  if (!list.length || (again !== true && !$('breaking').hidden)) return;
  breakList = list; breakAt = 0;
  drawBreaking();
}
function drawBreaking() {
  const s = breakList[breakAt], box = $('breaking'), first = box.hidden;
  breakSeen.add(s.id);
  box.hidden = false;
  box.className = first ? 'drop' : '';
  box.innerHTML = `<b><i></i>ब्रेकिंग न्यूज़</b>${s.image ? `<img src="${esc(s.image)}" alt="" referrerpolicy="no-referrer">` : ''}
    <button id="break-open"><span>${esc(s.title)}</span><small>${esc(s.source)}, ${ago(s.time)}</small></button>
    ${breakList.length > 1 ? `<button id="break-next" aria-label="अगली ब्रेकिंग न्यूज़">${breakAt + 1}/${breakList.length} ›</button>` : ''}
    <button id="break-close" aria-label="ब्रेकिंग न्यूज़ बंद करें">×</button><u></u>`;
  $('break-open').onclick = () => { hideBreaking(); openStory(s.id); };
  $('break-close').onclick = hideBreaking;
  if ($('break-next')) $('break-next').onclick = () => { breakAt = (breakAt + 1) % breakList.length; drawBreaking(); $('break-next').focus(); };
  waitBreaking();
}
function waitBreaking() {
  clearTimeout(breakTimer);
  breakTimer = setTimeout(() => {
    if ($('breaking').matches(':hover, :focus-within')) return waitBreaking(); // being read: hold it
    if (++breakAt < breakList.length) drawBreaking(); else hideBreaking();
  }, BREAK_EACH);
}
function hideBreaking() { clearTimeout(breakTimer); $('breaking').hidden = true; }
$('alert').addEventListener('click', () => showBreaking(true));

/* Motion: each section brings its stories in differently as you scroll to them */
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const enter = new IntersectionObserver(list => {
  list.filter(e => e.isIntersecting).forEach((e, i) => {
    e.target.style.animationDelay = i * 70 + 'ms';
    e.target.classList.replace('wait', 'in');
    enter.unobserve(e.target);
  });
}, { rootMargin: '0px 0px -8% 0px' });
const spy = new IntersectionObserver(list => list.forEach(e => {
  if (!e.isIntersecting) return;
  const k = e.target.dataset.k ?? '';
  $('nav').closest('nav').dataset.k = k;
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('here', a.dataset.k === k));
}), { rootMargin: '-45% 0px -54% 0px' });
function animate() {
  enter.disconnect(); spy.disconnect();
  $('nav').closest('nav').dataset.k = view === 'home' || query ? '' : view;
  if (view === 'home' && !query) for (const el of $('main').children) spy.observe(el);
  if (calm) return;
  for (const el of $('main').querySelectorAll('.band .tag, .band .card, .bars')) {
    if (el.getBoundingClientRect().top < innerHeight) continue; // already on screen
    el.classList.add('wait');
    enter.observe(el);
  }
}

/* Video window */
function openVideo(id) {
  const v = news.videos.find(x => x.id === id);
  if (!v) return;
  const box = $('player');
  box.innerHTML = `<div class="frame${v.short ? ' tall' : ''}"><iframe src="https://www.youtube-nocookie.com/embed/${esc(v.id)}?autoplay=1&rel=0&hl=hi" title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
    <div class="body"><h2 id="video-title">${esc(v.title)}</h2><div class="acts"><a href="https://www.youtube.com/watch?v=${esc(v.id)}" target="_blank" rel="noopener noreferrer">YouTube पर देखें</a><button id="video-close">बंद करें</button></div></div>`;
  $('video-close').onclick = closeVideo;
  box.showModal();
}
// Emptying the window stops the sound; the close event covers the Escape key.
function closeVideo() { $('player').close(); $('player').innerHTML = ''; }
$('player').addEventListener('close', e => { e.target.innerHTML = ''; });
$('player').addEventListener('click', e => { if (e.target === e.currentTarget) closeVideo(); });

/* Story window */
function openStory(id) {
  const s = news?.stories.find(x => x.id === id) ?? pending?.stories.find(x => x.id === id) ?? saved.find(x => x.id === id);
  if (!s) return;
  const isSaved = () => saved.some(x => x.id === s.id);
  const saveText = () => (isSaved() ? 'सेव हो गई' : 'सेव करें');
  const box = $('story');
  box.dataset.k = s.section;
  box.innerHTML = `<button class="close" id="close" aria-label="बंद करें">×</button>${picture(s, true)}
    <div class="body"><div class="meta"><b>${esc(s.source)}</b><span>${fmt(s.time, { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}</span></div>
    <h2 id="story-title">${esc(s.title)}</h2>${s.summary ? `<p>${esc(s.summary)}</p>` : ''}
    <div class="acts"><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.source)} पर पूरा पढ़ें</a>
      <button id="save">${saveText()}</button><button id="share">शेयर करें</button></div>
    ${s.also.length ? `<h3>बाकी मीडिया ने क्या लिखा</h3><ul>${s.also.map(a => `<li><a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer"><b>${esc(a.source)}, ${ago(a.time)}</b>${esc(a.title)}</a></li>`).join('')}</ul>` : ''}</div>`;
  $('close').onclick = () => box.close();
  $('save').onclick = () => {
    saved = isSaved() ? saved.filter(x => x.id !== s.id) : [s, ...saved];
    try { localStorage.setItem('samvad-saved', JSON.stringify(saved)); } catch { toast('यह ब्राउज़र ख़बर सेव नहीं करने दे रहा'); }
    $('save').textContent = saveText();
    if (view === 'saved' && !query) render(); else renderNav();
  };
  $('share').onclick = async () => {
    try {
      if (navigator.share) await navigator.share({ title: s.title, url: s.url });
      else { await navigator.clipboard.writeText(`${s.title}\n${s.url}`); toast('लिंक कॉपी हो गया'); }
    } catch (e) { if (e.name !== 'AbortError') toast('यह ख़बर शेयर नहीं हो सकी'); }
  };
  box.showModal();
  box.scrollTop = 0;
}
let toastTimer;
function toast(msg) {
  $('toast').textContent = msg;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), 2200);
}

/* Events */
$('main').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.id) openStory(b.dataset.id);
  else if (b.dataset.video) openVideo(b.dataset.video);
  else if (b.dataset.move) {
    const row = b.closest('.band').querySelector('.strip');
    row.scrollBy({ left: b.dataset.move * row.clientWidth * .8, behavior: calm ? 'auto' : 'smooth' });
  }
  else if (b.dataset.hour) {
    hour = +b.dataset.hour;
    document.querySelectorAll('[data-hour]').forEach(x => x.setAttribute('aria-pressed', x === b));
    $('hour').innerHTML = hourList();
  } else if (b.id === 'load') { shown += PAGE; render(); } else if (b.id === 'retry') load();
});
$('story').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
$('search').addEventListener('submit', e => e.preventDefault());
$('q').addEventListener('input', e => { query = e.target.value.trim(); shown = PAGE; render(); });
$('day').addEventListener('change', e => { date = e.target.value === news.today ? '' : e.target.value; hour = null; shown = PAGE; load(); });
$('fresh').addEventListener('click', () => { news = pending; pending = null; $('fresh').hidden = true; render(); scrollTo({ top: 0 }); });
// A picture that will not load becomes a section tile.
document.addEventListener('error', e => {
  const pic = e.target.closest?.('.pic');
  if (!pic) return;
  pic.className = 'pic none';
  pic.textContent = SECTIONS[pic.dataset.s] ?? '';
}, true);

function route() {
  const k = location.hash.slice(1);
  if (k === 'main') return;
  view = Object.hasOwn(NAV, k) ? k : 'home';
  query = $('q').value = '';
  shown = PAGE;
  render();
  scrollTo({ top: 0 });
  document.querySelector('#nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
addEventListener('hashchange', route);
route();
load();
setInterval(() => load(true), POLL);
setInterval(status, 60e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden && news && Date.now() - news.updated > POLL) load(true); });
