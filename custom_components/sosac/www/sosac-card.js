/**
 * Sosáč — Lovelace karta pro Home Assistant.
 *
 * Prochází katalog sosac.tv (filmy, seriály, hledání) a přehrává
 * resolvované streamy přímo v prohlížeči, kde je dashboard otevřený.
 * Data a resolve zajišťuje integrace `sosac` přes websocket API —
 * žádné credentials ani CORS problém v prohlížeči.
 *
 * Konfigurace karty:
 *   type: custom:sosac-card
 *   title: Sosáč        (volitelné)
 */
const VIEWS = ['player', 'movies', 'series', 'history', 'search'];
const VIEW_TITLES = { player: 'Přehrávač', movies: 'Filmy', series: 'Seriály',
  history: 'Historie', search: 'Hledat' };

const TAB_ICONS = { player: 'play', movies: 'movie', series: 'series', history: 'history', search: 'search' };

const CARD_VERSION = '0.5.0';
(function versionGuard() {
  try {
    const key = 'sosac-card-version';
    const prev = localStorage.getItem(key);
    if (prev === CARD_VERSION) return;
    localStorage.setItem(key, CARD_VERSION);
    if (prev !== null) location.reload();
  } catch { /* localStorage nedostupný */ }
})();

const ICONS = {
  play: 'M8,5.14V19.14L19,12.14L8,5.14Z',
  pause: 'M14,19H18V5H14M6,19H10V5H6V19Z',
  back: 'M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z',
  close: 'M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z',
  search: 'M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z',
  movie: 'M18,4L20,8H17L15,4H13L15,8H12L10,4H8L10,8H7L5,4H4A2,2 0 0,0 2,6V18A2,2 0 0,0 4,20H20A2,2 0 0,0 22,18V4H18Z',
  series: 'M21,17H3V5H1V19A2,2 0 0,0 3,21H21M23,5H7A2,2 0 0,0 5,7V15A2,2 0 0,0 7,17H23A2,2 0 0,0 25,15V7A2,2 0 0,0 23,5Z',
  folder: 'M10,4H4C2.89,4 2,4.89 2,6V18A2,2 0 0,0 4,20H20A2,2 0 0,0 22,18V8C22,6.89 21.1,6 20,6H12L10,4Z',
  fullscreen: 'M5,5H10V7H7V10H5V5M14,5H19V10H17V7H14V5M17,14H19V19H14V17H17V14M10,17V19H5V14H7V17H10Z',
  fullscreenExit: 'M14,14H19V16H16V19H14V14M5,14H10V19H8V16H5V14M19,10H14V5H16V8H19V10M10,5V10H5V8H8V5H10Z',
  settings: 'M12,15.5A3.5,3.5 0 0,1 8.5,12A3.5,3.5 0 0,1 12,8.5A3.5,3.5 0 0,1 15.5,12A3.5,3.5 0 0,1 12,15.5M19.43,12.97C19.47,12.65 19.5,12.33 19.5,12C19.5,11.67 19.47,11.34 19.43,11L21.54,9.37C21.73,9.22 21.78,8.95 21.66,8.73L19.66,5.27C19.54,5.05 19.27,4.96 19.05,5.05L16.56,6.05C16.04,5.66 15.5,5.32 14.87,5.07L14.5,2.42C14.46,2.18 14.25,2 14,2H10C9.75,2 9.54,2.18 9.5,2.42L9.13,5.07C8.5,5.32 7.96,5.66 7.44,6.05L4.95,5.05C4.73,4.96 4.46,5.05 4.34,5.27L2.34,8.73C2.21,8.95 2.27,9.22 2.46,9.37L4.57,11C4.53,11.34 4.5,11.67 4.5,12C4.5,12.33 4.53,12.65 4.57,12.97L2.46,14.63C2.27,14.78 2.21,15.05 2.34,15.27L4.34,18.73C4.46,18.95 4.73,19.03 4.95,18.95L7.44,17.94C7.96,18.34 8.5,18.68 9.13,18.93L9.5,21.58C9.54,21.82 9.75,22 10,22H14C14.25,22 14.46,21.82 14.5,21.58L14.87,18.93C15.5,18.67 16.04,18.34 16.56,17.94L19.05,18.95C19.27,19.03 19.54,18.95 19.66,18.73L21.66,15.27C21.78,15.05 21.73,14.78 21.54,14.63L19.43,12.97Z',
  eq: 'M10,20H14V4H10M16,20H20V8H16M4,20H8V12H4V20Z',
  next: 'M16,18H18V6H16M6,18L14.5,12L6,6V18Z',
  chevron: 'M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z',
  star: 'M12,17.27L18.18,21L16.54,13.97L22,9.24L14.81,8.63L12,2L9.19,8.63L2,9.24L7.46,13.97L5.82,21L12,17.27Z',
  eye: 'M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9M12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17M12,4.5C7,4.5 2.73,7.61 1,12C2.73,16.39 7,19.5 12,19.5C17,19.5 21.27,16.39 23,12C21.27,7.61 17,4.5 12,4.5Z',
  check: 'M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z',
  history: 'M13.5,8H12V13L16.28,15.54L17,14.33L13.5,12.25V8M13,3A9,9 0 0,0 4,12H1L4.96,16.03L9,12H6A7,7 0 0,1 13,5A7,7 0 0,1 20,12A7,7 0 0,1 13,19C11.07,19 9.32,18.21 8.06,16.94L6.64,18.36C8.27,20 10.5,21 13,21A9,9 0 0,0 22,12A9,9 0 0,0 13,3Z',
};
function icon(name, size = 22) {
  const wh = size ? ` width="${size}" height="${size}"` : '';
  return `<svg viewBox="0 0 24 24"${wh} fill="currentColor" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
}

/**
 * Sdílený stav na window — <video> overlay přežije zničení a
 * znovuvytvoření karty (HA kartu při přepnutí pohledu odebere z DOMu).
 */
const STORE_KEY = '__sosacStore';
function store() {
  if (!window[STORE_KEY]) {
    window[STORE_KEY] = {
      overlay: null,   // overlay div v document.body
      video: null,     // <video>
      nowPlaying: null,// {title}
      streams: null,   // varianty streamu (kvalita/stopa)
      streamIndex: 0,
      ws: null,        // callWS funkce z karty
      eqCtx: null, eqFilters: null, eqOn: false,
      listeners: new Set(),
      watched: new Set(),  // ID zhlédnutých videí (sdílené přes HA úložiště)
      watchedVer: 0,       // zvyšuje se při změně → karta překreslí značky
      playlist: null,      // {items, index} — epizody seriálu pro "další díl"
    };
  }
  return window[STORE_KEY];
}

// --- ekvalizér (Web Audio API) -------------------------------------------
// MediaElementSource vyžaduje CORS/same-origin — CDN hlavičky neposílá,
// proto EQ přepne zdroj videa na HA proxy (jinak by zvuk ztichl).
const EQ_BANDS = [60, 250, 1000, 4000, 12000];

function eqGains() {
  try {
    const g = JSON.parse(localStorage.getItem('sosac-eq') || 'null');
    if (Array.isArray(g) && g.length === EQ_BANDS.length) return g;
  } catch { /* ok */ }
  return EQ_BANDS.map(() => 0);
}

// --- nastavení přehrávače (persistované) -----------------------------------
const DEFAULT_SETTINGS = { speed: 1, seekStep: 10, autoResume: true };
function getSettings() {
  try {
    const s = JSON.parse(localStorage.getItem('sosac-settings') || 'null');
    if (s && typeof s === 'object') return { ...DEFAULT_SETTINGS, ...s };
  } catch { /* ok */ }
  return { ...DEFAULT_SETTINGS };
}
function saveSettings(patch) {
  const s = { ...getSettings(), ...patch };
  try { localStorage.setItem('sosac-settings', JSON.stringify(s)); } catch { /* ok */ }
  return s;
}

const OV_CSS = `
.sosac-ov{position:fixed;inset:0;z-index:9999;display:none;flex-direction:column;background:#06060b;color:#f2f1f7;
  --a1:#f2680c;--a2:#d4381c;--glass:rgba(20,20,30,.88);--line:rgba(255,255,255,.1);
  font-family:var(--ha-font-family-body,Roboto,system-ui,sans-serif);}
.sosac-ov video{position:relative;flex:1 1 0;min-height:0;width:100%;object-fit:contain;background:#000;}
.sosac-top{position:relative;flex:none;z-index:6;}
.sosac-bar{position:relative;display:flex;align-items:center;gap:6px;
  padding:10px 14px;background:#0d0d14;border-bottom:1px solid var(--line);}
.sosac-title{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px;padding-left:6px;}
.sosac-title .sub{font-family:inherit;font-weight:500;font-size:12px;line-height:1.2;color:#b6b3c9;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.sosac-title .main{font-family:inherit;font-weight:600;font-size:17px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
}
.sosac-ctl{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;padding:0;
  border:none;border-radius:50%;background:transparent;color:#d9d7e6;cursor:pointer;transition:background .15s,color .15s;}
.sosac-ctl:hover{background:rgba(255,255,255,.14);color:#fff;}
.sosac-ctl.on{color:#fff;background:linear-gradient(135deg,var(--a1),var(--a2));}
.sosac-ctl:focus-visible,.sosac-pill:focus-visible,.sosac-quality:focus-visible{outline:2px solid #fff;outline-offset:2px;}
.sosac-pill{display:none;align-items:center;gap:6px;height:38px;padding:0 16px 0 12px;border:none;border-radius:19px;
  color:#fff;font-family:inherit;font-weight:600;font-size:14px;line-height:1;white-space:nowrap;cursor:pointer;
  background:linear-gradient(135deg,var(--a1),var(--a2));box-shadow:0 4px 18px rgba(242,104,12,.4);}
.sosac-pill:hover{filter:brightness(1.1);}
.sosac-pill:disabled{opacity:.6;cursor:progress;}
.sosac-pill.ghost{background:rgba(255,255,255,.12);box-shadow:none;padding:0 16px;}
.sosac-quality{display:none;height:34px;padding:0 10px;border:1px solid var(--line);border-radius:17px;
  background:rgba(255,255,255,.08);color:#eee;font-family:inherit;font-weight:500;font-size:13px;}
.sosac-quality option{color:#111;}
.sosac-panels{position:absolute;top:100%;margin-top:8px;right:16px;left:16px;z-index:4;display:flex;flex-direction:column;
  align-items:flex-end;gap:10px;pointer-events:none;}
.sosac-panel{pointer-events:auto;display:none;gap:16px;align-items:flex-start;padding:14px 18px;
  border-radius:16px;background:var(--glass);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);
  border:1px solid var(--line);box-shadow:0 16px 48px rgba(0,0,0,.55);max-width:calc(100% - 32px);box-sizing:border-box;}
.sosac-panel.eq{flex-wrap:wrap;justify-content:center;}
.sosac-panel.settings{align-items:center;flex-wrap:wrap;}
.sosac-band{display:flex;flex-direction:column;align-items:center;gap:6px;font-family:inherit;font-weight:500;font-size:11px;color:#b6b3c9;}
.sosac-band input{writing-mode:vertical-lr;direction:rtl;height:92px;accent-color:var(--a1);}
.sosac-band .v{color:#7f7c93;font-variant-numeric:tabular-nums;}
.sosac-panel label.opt,.sosac-panel .lbl{display:flex;align-items:center;gap:8px;font-family:inherit;font-weight:500;font-size:13px;color:#c9c6da;}
.sosac-panel select{height:32px;padding:0 8px;border:1px solid var(--line);border-radius:8px;
  background:rgba(255,255,255,.08);color:#eee;font-family:inherit;font-weight:500;font-size:13px;}
.sosac-panel select option{color:#111;}
.sosac-panel input[type=checkbox]{accent-color:var(--a1);width:16px;height:16px;}
.sosac-panel .small{border:1px solid var(--line);background:rgba(255,255,255,.08);color:#e6e4f2;border-radius:8px;
  padding:6px 12px;font-family:inherit;font-weight:500;font-size:12px;cursor:pointer;align-self:center;}
.sosac-panel .small:hover{background:rgba(255,255,255,.16);}
.sosac-note{display:none;align-self:center;max-width:220px;font-family:inherit;font-weight:500;font-size:12px;color:#ff9aa8;}
.sosac-buf{margin-left:auto;font-family:inherit;font-weight:500;font-size:12px;color:#7f7c93;font-variant-numeric:tabular-nums;}
.sosac-end{position:absolute;inset:0;z-index:5;display:none;flex-direction:column;align-items:center;justify-content:center;
  gap:18px;text-align:center;padding:24px;background:radial-gradient(ellipse at 50% 60%,rgba(150,60,16,.5),rgba(6,6,11,.94) 70%);}
.sosac-end .sub{font-family:inherit;font-weight:500;font-size:14px;color:#b6b3c9;}
.sosac-end .main{font-family:inherit;font-weight:600;font-size:26px;line-height:1.25;max-width:640px;}
.sosac-end .row{display:flex;gap:10px;margin-top:4px;}
.sosac-end .sosac-pill{display:inline-flex;height:46px;border-radius:23px;padding:0 22px 0 16px;font-size:15px;}
.sosac-end .sosac-pill.ghost{height:46px;}
@media (max-width:560px){
  .sosac-bar{flex-wrap:wrap;row-gap:2px;padding:8px 8px 6px;}
  .sosac-title{order:-1;flex:1 1 100%;padding:2px 6px 4px;}
  .sosac-title .main{font-size:15px;}
  .sosac-pill{margin-right:auto;}
  .sosac-pill .long{display:none;}
  .sosac-ctl{width:36px;height:36px;}
  .sosac-fs{display:none;}   /* na mobilu je celá obrazovka v ovládání videa */
  .sosac-panels{left:8px;right:8px;}
}
@media (prefers-reduced-motion:reduce){.sosac-ov *{transition:none!important;}}
`;
function ensureOverlayStyle() {
  if (document.getElementById('sosac-ov-style')) return;
  const el = document.createElement('style');
  el.id = 'sosac-ov-style';
  el.textContent = OV_CSS;
  document.head.appendChild(el);
}

function buildEqPanel(st) {
  const gains = eqGains();
  st.eqPanel.innerHTML = EQ_BANDS.map((f, i) => `
    <label class="sosac-band">
      <input type="range" min="-12" max="12" step="1" value="${gains[i]}"
        data-band="${i}" orient="vertical" aria-label="${f} Hz">
      <span>${f >= 1000 ? f / 1000 + 'k' : f}</span>
      <span class="v" data-bandval="${i}">${gains[i] > 0 ? '+' : ''}${gains[i]}</span>
    </label>`).join('');
  st.eqPanel.addEventListener('input', (ev) => {
    const band = ev.target.dataset && ev.target.dataset.band;
    if (band === undefined) return;
    const v = +ev.target.value;
    if (st.eqFilters) st.eqFilters[+band].gain.value = v;
    const g = eqGains(); g[+band] = v;
    try { localStorage.setItem('sosac-eq', JSON.stringify(g)); } catch { /* ok */ }
    const val = st.eqPanel.querySelector(`[data-bandval="${band}"]`);
    if (val) val.textContent = (v > 0 ? '+' : '') + v;
  });
  const off = document.createElement('button');
  off.className = 'small';
  off.textContent = 'Vypnout ekvalizér';
  off.onclick = () => disableEq(st);
  const note = document.createElement('span');
  note.className = 'sosac-note';
  st.eqNote = note;
  st.eqPanel.append(off, note);
}

function ensureEqGraph(st) {
  if (st.eqCtx) return true;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const src = ctx.createMediaElementSource(st.video);
    const filters = EQ_BANDS.map((f, i) => {
      const bq = ctx.createBiquadFilter();
      bq.type = i === 0 ? 'lowshelf' : (i === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking');
      bq.frequency.value = f;
      bq.gain.value = eqGains()[i];
      return bq;
    });
    let node = src;
    filters.forEach((f) => { node.connect(f); node = f; });
    node.connect(ctx.destination);
    st.eqCtx = ctx;
    st.eqFilters = filters;
    return true;
  } catch (e) {
    console.error('[sosac-card] eq graph:', e);
    return false;
  }
}

async function proxySrc(st, url) {
  if (!st.ws) throw new Error('hass není k dispozici');
  const path = `/api/sosac/stream?u=${encodeURIComponent(url)}`;
  const signed = await st.ws({ type: 'auth/sign_path', path, expires: 3600 });
  return signed.path;
}

// URL vhodnou pro MediaElementSource — musí být same-origin, jinak Web Audio
// zvuk umlčí. s.url už může být podepsaná proxy cesta (mixed content v _play).
async function proxiedUrl(st, s) {
  if (!s.proxyUrl) s.proxyUrl = s.url.startsWith('/') ? s.url : await proxySrc(st, s.url);
  return s.proxyUrl;
}

// --- historie sledování + pozice (sdílené přes HA úložiště) -----------------
function wsSend(payload) {
  const st = store();
  if (!st.ws) return Promise.resolve(null);
  return st.ws(payload).catch((e) => { console.error('[sosac-card] ws:', e); return null; });
}

function pushHistory(item) {
  wsSend({ type: 'sosac/history_push', item: {
    id: item.id, title: item.title, img: item.img || null,
    series_id: item.series_id || null, series_title: item.series_title || null,
  } });
}

// --- zhlédnuté ---------------------------------------------------------------
async function loadWatched() {
  const res = await wsSend({ type: 'sosac/watched' });
  if (!res) return;
  const st = store();
  st.watched = new Set(res.ids || []);
  st.watchedVer++;
}

function markWatched(id, watched) {
  if (!id) return Promise.resolve();
  const st = store();
  if (watched === st.watched.has(id)) return Promise.resolve();
  if (watched) st.watched.add(id); else st.watched.delete(id);
  st.watchedVer++;
  emit();
  return wsSend({ type: 'sosac/watched_set', video_id: id, watched });
}

// --- další díl --------------------------------------------------------------
const isEpisode = (i) => i && i.type === 'video' && i.id && i.season !== undefined;

function displayTitle(item) {
  const stitle = item.series_title;
  return stitle && !item.title.startsWith(stitle) ? `${stitle}: ${item.title}` : item.title;
}

function nextEpisode(st) {
  const pl = st.playlist;
  return pl && pl.items[pl.index + 1] ? pl.items[pl.index + 1] : null;
}

function updateNext(st) {
  if (!st.nextBtn) return;
  const n = nextEpisode(st);
  st.nextBtn.style.display = n ? 'inline-flex' : 'none';
  st.nextBtn.title = n ? `Další díl: ${n.title} (N)` : '';
}

// Epizody seriálu pro položku, která přišla bez seznamu (např. z historie).
async function loadPlaylist(item) {
  const st = store();
  const res = await wsSend({ type: 'sosac/browse', path: item.series_id });
  if (!res || !st.currentItem || st.currentItem.id !== item.id) return;
  const items = (res.items || []).filter(isEpisode).map((e) => ({
    ...e, series_id: item.series_id, series_title: item.series_title }));
  const index = items.findIndex((e) => e.id === item.id);
  if (index < 0) return;
  st.playlist = { items, index };
  updateNext(st);
}

async function playNext() {
  const st = store();
  const next = nextEpisode(st);
  if (!next || st.nextBusy) return;
  st.nextBusy = true;
  st.nextBtn.style.opacity = '.5';
  try {
    if (st.currentItem && st.video.duration > 60) {
      setPos(st.currentItem.id, st.video.currentTime, st.video.duration);
    }
    await resolveAndPlay(next, { items: st.playlist.items, index: st.playlist.index + 1 });
  } catch (e) {
    console.error('[sosac-card] next:', e);
    const prev = st.titleEl.innerHTML;
    st.titleEl.innerHTML = `<span class="main">Další díl se nepodařilo načíst: ${esc(e.message || e)}</span>`;
    setTimeout(() => { if (st.titleEl.textContent.startsWith('Další díl se')) st.titleEl.innerHTML = prev; }, 4000);
  } finally {
    st.nextBusy = false;
    st.nextBtn.style.opacity = '';
  }
}

function setPos(id, t, duration) {
  wsSend({ type: 'sosac/position_set', video_id: id,
           pos: Math.floor(t), duration: duration || 0 });
}

// navázání pozice + periodické ukládání
function trackPosition(st, id) {
  clearInterval(st.posTimer);
  st.posTimer = setInterval(() => {
    if (st.video && !st.video.paused && st.video.duration > 60) {
      setPos(id, st.video.currentTime, st.video.duration);
      // backend označí zhlédnuté sám (≥ 90 %); lokální stav jen zrcadlíme
      if (!st.watched.has(id) && st.video.currentTime / st.video.duration >= 0.9) {
        st.watched.add(id); st.watchedVer++; emit();
      }
    }
  }, 5000);
}

function isSameOriginSrc(src) {
  try { return new URL(src, location.href).origin === location.origin; }
  catch { return false; }
}

function eqSetNote(st, msg) {
  if (!st.eqNote) return;
  st.eqNote.textContent = msg || '';
  st.eqNote.style.display = msg ? 'block' : 'none';
}

function eqActivated(st) {
  // graf se tvoří až na same-origin zdroji (jinak by Web Audio zvuk umlčel)
  if (!ensureEqGraph(st)) { eqSetNote(st, 'EQ se nepodařilo inicializovat'); return; }
  st.eqCtx.resume().catch(() => {});
  // po případném bypassu obnovit uložené hodnoty sliderů
  st.eqFilters.forEach((f, i) => { f.gain.value = eqGains()[i]; });
  st.eqOn = true;
  st.eqBtn.classList.add('on');
  eqSetNote(st, '');
}

async function enableEq(st) {
  const s = st.streams && st.streams[st.streamIndex];
  st.eqPanel.style.display = 'flex';   // překryvný panel rovnou vidět
  if (!s || !st.video.src) { eqSetNote(st, 'Nejprve spusť video'); return; }
  if (isSameOriginSrc(st.video.src)) { eqActivated(st); return; }
  // cross-origin → EQ vyžaduje proxy; video přepneme až po načtení proxy,
  // při selhání se vrátí přímé URL a přehrávání běží dál bez EQ
  eqSetNote(st, 'Načítám přes proxy…');
  try {
    await proxiedUrl(st, s);
  } catch (e) {
    console.error('[sosac-card] eq proxy:', e);
    eqSetNote(st, 'EQ nedostupný – HA proxy selhala');
    return;
  }
  const v = st.video;
  const pos = v.currentTime || 0;
  const wasPlaying = !v.paused;
  const cleanup = () => {
    v.removeEventListener('loadedmetadata', onOk);
    v.removeEventListener('error', onErr);
  };
  const onOk = () => {
    cleanup();
    v.currentTime = pos;
    if (wasPlaying) v.play().catch(() => {});
    eqActivated(st);
  };
  const onErr = () => {
    cleanup();
    s.proxyUrl = null;
    v.src = s.url;
    if (wasPlaying) v.play().catch(() => {});
    eqSetNote(st, 'Proxy stream selhal – EQ nedostupný');
  };
  v.addEventListener('loadedmetadata', onOk);
  v.addEventListener('error', onErr);
  v.src = s.proxyUrl;
}

// Bypass: MediaElementSource nejde z grafu odpojit, takže "vypnutí" = všechny
// filtry na 0 dB. Video musí zůstat na proxy URL — přímé cross-origin URL by
// přes Web Audio umlčelo zvuk.
function disableEq(st) {
  if (st.eqFilters) st.eqFilters.forEach((f) => { f.gain.value = 0; });
  st.eqOn = false;
  st.eqBtn.classList.remove('on');
  st.eqBtn.title = 'Ekvalizér';
  st.eqPanel.style.display = 'none';
}

function syncFsIcon(st) {
  const fs = document.fullscreenElement || document.webkitFullscreenElement;
  st.fsBtn.innerHTML = icon(fs ? 'fullscreenExit' : 'fullscreen', 24);
  st.fsBtn.title = fs ? 'Zrušit celou obrazovku' : 'Celá obrazovka';
}

function toggleFullscreen(st) {
  const doc = document;
  if (doc.fullscreenElement || doc.webkitFullscreenElement) {
    (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc);
    return;
  }
  // fullscreen celého overlaye — horní lišta a EQ panel zůstanou viditelné
  // fallback na nativní fullscreen videa (WebView/Companion/iOS, nebo když
  // prohlížeč overlay fs odmítne — requestFullscreen vrací rejected promise)
  const videoFs = () => {
    if (st.video.webkitEnterFullscreen) st.video.webkitEnterFullscreen();
    else if (st.video.requestFullscreen) st.video.requestFullscreen().catch(() => {});
  };
  const req = st.overlay.requestFullscreen || st.overlay.webkitRequestFullscreen;
  if (req) {
    try {
      const p = req.call(st.overlay);
      if (p && p.catch) { p.catch(() => videoFs()); return; }
      return;
    } catch { /* fall through */ }
  }
  videoFs();
}
// --- panel nastavení + buffer indikátor -------------------------------------
function buildSettingsPanel(st) {
  const s = getSettings();
  const p = st.settingsPanel;
  p.innerHTML = '';
  const mkSelect = (opts, cur) => {
    const sel = document.createElement('select');
    sel.innerHTML = opts.map(([v, t]) =>
      `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${t}</option>`).join('');
    return sel;
  };
  const field = (text, control) => {
    const l = document.createElement('label');
    l.className = 'lbl';
    l.append(text, control);
    return l;
  };
  const speed = mkSelect([[0.5, '0.5×'], [0.75, '0.75×'], [1, '1×'], [1.25, '1.25×'],
    [1.5, '1.5×'], [1.75, '1.75×'], [2, '2×']], s.speed);
  speed.onchange = () => {
    const v = +speed.value;
    saveSettings({ speed: v });
    if (st.video) st.video.playbackRate = v;
  };
  const step = mkSelect([[5, '5 s'], [10, '10 s'], [15, '15 s'], [30, '30 s'],
    [60, '60 s']], s.seekStep);
  step.onchange = () => saveSettings({ seekStep: +step.value });
  const autoWrap = document.createElement('label');
  autoWrap.className = 'opt';
  const auto = document.createElement('input');
  auto.type = 'checkbox';
  auto.checked = s.autoResume;
  auto.onchange = () => saveSettings({ autoResume: auto.checked });
  autoWrap.append(auto, document.createTextNode('Navazovat na pozici'));
  const buf = document.createElement('span');
  buf.className = 'sosac-buf';
  st.bufEl = buf;
  p.append(field('Rychlost', speed), field('Skok ←/→', step), autoWrap, buf);
}

function updateBuf(st) {
  if (!st.bufEl || !st.video || !st.video.buffered) return;
  const v = st.video;
  const b = v.buffered;
  for (let i = b.length - 1; i >= 0; i--) {
    if (b.start(i) <= v.currentTime) {
      st.bufEl.textContent = `buffer ${Math.max(0, b.end(i) - v.currentTime).toFixed(0)} s`;
      return;
    }
  }
  st.bufEl.textContent = 'buffer 0 s';
}

function emit() {
  store().listeners.forEach((fn) => { try { fn(); } catch {} });
}

function btn(cls, iconName, title, size = 22) {
  const b = document.createElement('button');
  b.className = cls;
  b.innerHTML = icon(iconName, size);
  b.title = title;
  b.setAttribute('aria-label', title);
  return b;
}

function setTitle(st, shown, item) {
  const sep = item && item.series_title && shown.startsWith(item.series_title)
    ? shown.slice(item.series_title.length).replace(/^:\s*/, '') : '';
  st.titleEl.innerHTML = sep
    ? `<span class="sub">${esc(item.series_title)}</span><span class="main">${esc(sep)}</span>`
    : `<span class="main">${esc(shown)}</span>`;
}

function showEnd(st, on) {
  const n = on ? nextEpisode(st) : null;
  if (!n) { st.endEl.style.display = 'none'; return; }
  st.endEl.querySelector('.main').textContent = n.title;
  st.endEl.style.display = 'flex';
}

function ensurePlayer() {
  const st = store();
  if (st.overlay) return st;
  ensureOverlayStyle();
  const overlay = document.createElement('div');
  overlay.className = 'sosac-ov';
  overlay.style.display = 'none';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Přehrávač Sosáč');

  const video = document.createElement('video');
  video.controls = true;
  video.playsInline = true;

  const bar = document.createElement('div');
  bar.className = 'sosac-bar';
  const title = document.createElement('div');
  title.className = 'sosac-title';
  const quality = document.createElement('select');
  quality.className = 'sosac-quality';
  quality.title = 'Kvalita a jazyk';
  quality.setAttribute('aria-label', 'Kvalita a jazyk');
  quality.onchange = () => switchStream(+quality.value);
  const nextBtn = document.createElement('button');
  nextBtn.className = 'sosac-pill';
  nextBtn.innerHTML = `${icon('next', 20)}<span>Další<span class="long"> díl</span></span>`;
  nextBtn.onclick = () => playNext();
  const eqBtn = btn('sosac-ctl', 'eq', 'Ekvalizér', 24);
  const settingsBtn = btn('sosac-ctl', 'settings', 'Nastavení', 24);
  const fsBtn = btn('sosac-ctl sosac-fs', 'fullscreen', 'Celá obrazovka', 24);
  fsBtn.onclick = () => toggleFullscreen(st);
  const closeBtn = btn('sosac-ctl', 'close', 'Zavřít', 26);
  closeBtn.onclick = () => stopPlayback();
  bar.append(title, nextBtn, quality, eqBtn, settingsBtn, fsBtn, closeBtn);

  const eqPanel = document.createElement('div');
  eqPanel.className = 'sosac-panel eq';
  const settingsPanel = document.createElement('div');
  settingsPanel.className = 'sosac-panel settings';

  // konec dílu: nabídka dalšího dílu uprostřed obrazovky
  const end = document.createElement('div');
  end.className = 'sosac-end';
  end.innerHTML = `<div class="sub">Další díl</div><div class="main"></div>
    <div class="row"></div>`;
  const endNext = document.createElement('button');
  endNext.className = 'sosac-pill';
  endNext.innerHTML = `${icon('play', 22)}<span>Přehrát</span>`;
  endNext.onclick = () => playNext();
  const endClose = document.createElement('button');
  endClose.className = 'sosac-pill ghost';
  endClose.textContent = 'Zavřít';
  endClose.onclick = () => stopPlayback();
  end.querySelector('.row').append(endNext, endClose);

  const panels = document.createElement('div');
  panels.className = 'sosac-panels';
  panels.append(settingsPanel, eqPanel);
  const top = document.createElement('div');
  top.className = 'sosac-top';
  top.append(bar, panels);
  overlay.append(top, video, end);
  document.body.appendChild(overlay);
  st.overlay = overlay;
  st.video = video;
  st.titleEl = title;
  st.qualityEl = quality;
  st.nextBtn = nextBtn;
  st.endEl = end;
  st.eqPanel = eqPanel;
  st.eqBtn = eqBtn;
  st.fsBtn = fsBtn;
  st.settingsPanel = settingsPanel;
  st.eqOn = false;
  buildEqPanel(st);
  buildSettingsPanel(st);
  // uložená hlasitost a rychlost z předchozích přehrávání
  try {
    const vol = JSON.parse(localStorage.getItem('sosac-volume') || 'null');
    if (vol) { video.volume = vol.v; video.muted = !!vol.m; }
  } catch { /* ok */ }
  video.playbackRate = getSettings().speed;
  video.addEventListener('volumechange', () => {
    try {
      localStorage.setItem('sosac-volume',
        JSON.stringify({ v: video.volume, m: video.muted }));
    } catch { /* ok */ }
  });
  video.addEventListener('progress', () => updateBuf(st));
  video.addEventListener('timeupdate', () => updateBuf(st));
  settingsBtn.onclick = () => {
    const open = settingsPanel.style.display !== 'flex';
    settingsPanel.style.display = open ? 'flex' : 'none';
    settingsBtn.classList.toggle('on', open);
    updateBuf(st);
  };
  video.addEventListener('dblclick', () => toggleFullscreen(st));
  ['fullscreenchange', 'webkitfullscreenchange'].forEach((ev) =>
    document.addEventListener(ev, () => syncFsIcon(st)));
  eqBtn.onclick = () => {
    if (!st.eqOn) { enableEq(st); return; }
    eqPanel.style.display = eqPanel.style.display === 'flex' ? 'none' : 'flex';
  };
  video.addEventListener('play', () => { showEnd(st, false); emit(); });
  video.addEventListener('pause', () => emit());
  video.addEventListener('ended', () => {
    if (st.currentItem) markWatched(st.currentItem.id, true);
    showEnd(st, true);
    emit();
  });
  document.addEventListener('keydown', (ev) => {
    if (st.overlay.style.display === 'none' ||
        (ev.target && ev.target.closest && ev.target.closest('input,select,textarea'))) return;
    const s = getSettings();
    const v = st.video;
    switch (ev.key) {
      case ' ':
        if (v.paused) v.play().catch(() => {}); else v.pause();
        ev.preventDefault();
        break;
      case 'ArrowLeft':
        v.currentTime = Math.max(0, v.currentTime - s.seekStep);
        break;
      case 'ArrowRight':
        if (v.duration) v.currentTime = Math.min(v.duration, v.currentTime + s.seekStep);
        break;
      case 'ArrowUp':
        v.muted = false;
        v.volume = Math.min(1, v.volume + 0.1);
        ev.preventDefault();
        break;
      case 'ArrowDown':
        v.volume = Math.max(0, v.volume - 0.1);
        ev.preventDefault();
        break;
      case 'f': case 'F': toggleFullscreen(st); break;
      case 'm': case 'M': v.muted = !v.muted; break;
      case 'n': case 'N': if (nextEpisode(st)) playNext(); break;
      case 'Escape':
        if (!document.fullscreenElement && !document.webkitFullscreenElement) stopPlayback();
        break;
    }
  });
  return st;
}

function streamLabel(s) {
  const parts = [];
  if (s.quality) parts.push(s.quality);
  if (s.lang) parts.push(s.lang);
  return parts.join(' · ') || 'stream';
}

function playStream(item, streams, index) {
  const st = ensurePlayer();
  item = { ...item, title: displayTitle(item) };
  setTitle(st, item.title, item);
  showEnd(st, false);
  st.nowPlaying = item.title;
  st.currentItem = item;
  pushHistory(item);
  updateNext(st);
  trackPosition(st, item.id);
  const resumePos = getSettings().autoResume ? (st.resumePos || 0) : 0;
  st.resumePos = 0;
  if (resumePos > 0) {
    const v = st.video;
    const resume = () => { v.currentTime = resumePos; v.removeEventListener('loadedmetadata', resume); };
    v.addEventListener('loadedmetadata', resume);
  }
  st.streams = streams;
  st.streamIndex = index;
  if (streams.length > 1) {
    st.qualityEl.innerHTML = streams.map((s, i) =>
      `<option value="${i}"${i === index ? ' selected' : ''}>${esc(streamLabel(s))}</option>`).join('');
    st.qualityEl.style.display = 'inline-block';
  } else {
    st.qualityEl.style.display = 'none';
  }
  const picked = streams[index];
  if (st.eqCtx && !picked.proxyUrl) {
    st.overlay.style.display = 'flex';
    proxiedUrl(st, picked).catch(() => {}).finally(() => {
      if (st.streams === streams && st.streamIndex === index) {
        st.video.src = picked.proxyUrl || picked.url;
        st.video.play().catch(() => {});
      }
    });
  } else {
    st.video.src = st.eqCtx ? picked.proxyUrl : picked.url;
    st.overlay.style.display = 'flex';
    st.video.play().catch(() => {});
  }
  st.video.playbackRate = getSettings().speed;
  emit();
}

function switchStream(index) {
  const st = store();
  if (!st.streams || index === st.streamIndex) return;
  st.streamIndex = index;
  try {
    localStorage.setItem('sosac-quality', st.streams[index].quality || '');
  } catch { /* ok */ }
  const pos = st.video.currentTime || 0;
  const v = st.video;
  const s = st.streams[index];
  const applySrc = () => {
    const wasPlaying = !v.paused;
    v.src = (st.eqCtx && s.proxyUrl) ? s.proxyUrl : s.url;
    const resume = () => {
      v.currentTime = pos;
      if (wasPlaying) v.play().catch(() => {});
      v.removeEventListener('loadedmetadata', resume);
    };
    v.addEventListener('loadedmetadata', resume);
    v.play().catch(() => {});
  };
  if (st.eqCtx && !s.proxyUrl) {
    proxiedUrl(st, s).then(applySrc).catch(() => { applySrc(); });
  } else {
    applySrc();
  }
}

function stopPlayback() {
  const st = store();
  if (document.fullscreenElement || document.webkitFullscreenElement) {
    (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  }
  if (st.video) {
    // poslední uložení pozice před zavřením
    if (st.currentItem && st.video.duration > 60) {
      setPos(st.currentItem.id, st.video.currentTime, st.video.duration);
    }
    st.video.pause(); st.video.removeAttribute('src'); st.video.load();
  }
  clearInterval(st.posTimer);
  if (st.overlay) st.overlay.style.display = 'none';
  st.nowPlaying = null;
  st.currentItem = null;
  st.playlist = null;
  updateNext(st);
  showEnd(st, false);
  emit();
}

// Resolve + spuštění přehrávání. Běží nezávisle na kartě (přežije její
// zničení), takže ho používá i tlačítko "Další díl" v overlayi.
async function resolveAndPlay(item, playlist) {
  const st = store();
  const res = await st.ws({ type: 'sosac/resolve', video_id: item.id });
  const streams = res.streams || [];
  if (!streams.length) throw new Error('Žádný stream nenalezen');
  // Proxy přes HA jen pro HTTP streamy na HTTPS dashboardu
  // (mixed content). Backend vrací HTTPS URL → normálně přímé URL.
  if (location.protocol === 'https:') {
    for (const s of streams) {
      if (/^http:\/\//i.test(s.url)) s.url = await proxySrc(st, s.url);
    }
  }
  // preference: uložená kvalita > 720p cs > 720p > první
  let pref = '';
  try { pref = localStorage.getItem('sosac-quality') || ''; } catch { /* ok */ }
  let idx = streams.findIndex((s) => s.quality === pref);
  if (idx < 0) idx = streams.findIndex((s) => s.quality === '720p' && /cs|cz/i.test(s.lang || ''));
  if (idx < 0) idx = streams.findIndex((s) => s.quality === '720p');
  if (idx < 0) idx = 0;
  const posRes = await st.ws({ type: 'sosac/position', video_id: item.id })
    .catch(() => null);
  st.resumePos = posRes ? posRes.pos || 0 : 0;
  st.playlist = playlist || null;
  playStream(item, streams, idx);
  // položka z historie přišla bez seznamu epizod → dotáhneme ho na pozadí
  if (!playlist && item.series_id) loadPlaylist(item).catch(() => {});
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

class SosacCard extends HTMLElement {
  set hass(hass) {
    this._hass = hass;
    store().ws = (p) => this._ws(p);
    if (this._root && !this._roots) this._browseRoot();
  }

  setConfig(config) {
    this._config = config || {};
    if (!this._root) {
      this._root = this.attachShadow({ mode: 'open' });
      this._root.innerHTML = this._tpl();
      this._bind();
      store().listeners.add(() => { this._syncMini(); this._refreshMarks(); });
    }
    this._view = 'movies';
    this._stack = [];         // [{title,id}]
    this._items = [];
    this._search = '';
    this._render();
    if (this._hass && !this._roots) this._browseRoot();
  }

  connectedCallback() {
    this._syncMini();
    this._onViewport = (ev) => {
      if (ev && ev.target && ev.target.classList && ev.target.classList.contains('list')) return;
      this._scheduleFit();
    };
    window.addEventListener('resize', this._onViewport);
    window.addEventListener('scroll', this._onViewport, true);  // i vnořené scrollery HA
    this._scheduleFit();
  }
  disconnectedCallback() {
    // overlay je na window, video hraje dál
    window.removeEventListener('resize', this._onViewport);
    window.removeEventListener('scroll', this._onViewport, true);
  }

  static getStubConfig() { return {}; }

  _ws(payload) {
    if (!this._hass) return Promise.reject(new Error('hass není k dispozici'));
    return this._hass.callWS(payload);
  }

  async _browse(id, title) {
    try {
      store().ws = (p) => this._ws(p);
      if (this._view === 'movies' || this._view === 'series') {
        this._root.querySelector('.list').innerHTML = this._skeleton();
      }
      const [res] = await Promise.all([
        this._ws({ type: 'sosac/browse', path: id || '' }),
        loadWatched(),
      ]);
      this._items = res.items || [];
      this._renderList();
      this._scrollToNext();
    } catch (e) {
      console.error('[sosac-card] browse:', e);
      this._toast(e.message || 'Načtení selhalo');
    }
  }

  async _browseRoot() {
    // root rozdělíme podle prefixu na Filmy/Seriály záložky
    try {
      const res = await this._ws({ type: 'sosac/browse', path: '' });
      const all = res.items || [];
      this._roots = {
        movies: all.filter((i) => i.title.startsWith('Filmy')),
        series: all.filter((i) => i.title.startsWith('Seriály')),
      };
      if (this._view === 'movies' || this._view === 'series') {
        if (this._stack.length === 0) this._items = this._roots[this._view] || [];
        this._renderList();
      }
    } catch (e) {
      console.error('[sosac-card] browseRoot:', e);
      this._toast(e.message || 'Integrace Sosáč není dostupná');
    }
  }

  async _loadSearchHistory() {
    try {
      const res = await this._ws({ type: 'sosac/search_history' });
      this._searchHist = res ? res.items || [] : [];
    } catch { this._searchHist = this._searchHist || []; }
    if (this._view === 'search') this._renderSearchResults();
  }

  // dotaz si pamatujeme, až když ho uživatel potvrdí (Enter / klik na výsledek /
  // klik v historii) — ne při každém napsaném písmenu
  _rememberSearch(q) {
    q = (q || '').trim();
    if (q.length < 3 || q.length > 100) return;
    this._searchHist = [q, ...(this._searchHist || []).filter(
      (h) => h.toLowerCase() !== q.toLowerCase())].slice(0, 20);
    this._ws({ type: 'sosac/search_history_push', query: q }).catch(() => {});
  }

  async _searchNow(q) {
    try {
      const box = this._root.querySelector('.list .results');
      if (box) box.innerHTML = this._skeleton(6);
      await loadWatched();
      const res = await this._ws({ type: 'sosac/search', query: q });
      if (q !== this._search.trim()) return;   // mezitím se dotaz změnil
      this._items = res.items || [];
      this._renderList();
    } catch (e) {
      console.error('[sosac-card] search:', e);
      this._toast(e.message || 'Hledání selhalo');
    }
  }

  // seznam epizod, ze kterého lze pustit "další díl" (jen při procházení seriálu)
  _playlistFor(item) {
    const top = this._stack[this._stack.length - 1];
    if (!isEpisode(item) || !top) return null;
    const items = this._items.filter(isEpisode).map((e) => ({
      ...e, series_id: top.id, series_title: top.title }));
    const index = items.findIndex((e) => e.id === item.id);
    return index < 0 ? null : { items, index };
  }

  async _play(item) {
    this._toast('Resolvuji stream…');
    try {
      store().ws = (p) => this._ws(p);
      const playlist = this._playlistFor(item);
      if (playlist) item = playlist.items[playlist.index];
      await resolveAndPlay(item, playlist);
      this._view = 'player';
      this._render();
    } catch (e) {
      console.error('[sosac-card] resolve:', e);
      this._toast(e.message || 'Resolve selhal');
    }
  }

  _open(item) {
    if (item.type === 'video') { this._play(item); return; }
    this._stack.push({ title: item.title, id: item.id });
    this._browse(item.id);
    this._renderNav();
  }

  _back() {
    this._stack.pop();
    if (this._stack.length === 0 && this._view === 'search') {
      // zpět z detailu seriálu na výsledky hledání (z cache, bez nového dotazu)
      const q = this._search.trim();
      this._items = [];
      if (q.length >= 3) this._searchNow(q); else this._renderSearchResults();
    } else if (this._stack.length === 0) {
      this._items = this._roots?.[this._view] || [];
      this._renderList();
    } else {
      this._browse(this._stack[this._stack.length - 1].id);
    }
    this._renderNav();
  }

  _toast(text) {
    const el = this._root.querySelector('.toast');
    if (!el) return;
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => el.classList.remove('show'), 3000);
  }

  _bind() {
    this._root.addEventListener('click', (ev) => {
      const tab = ev.target.closest('[data-view]');
      if (tab) {
        this._view = tab.dataset.view;
        this._stack = [];
        this._items = this._roots?.[this._view] || [];
        this._render();
        if (this._view === 'search') {
          this._root.querySelector('.search-input')?.focus();
          this._loadSearchHistory();
        }
        return;
      }
      const back = ev.target.closest('.nav-back');
      if (back) { this._back(); return; }
      const eye = ev.target.closest('[data-eye]');
      if (eye) {
        ev.stopPropagation();
        const id = eye.dataset.eye;
        markWatched(id, !store().watched.has(id));
        return;
      }
      const sh = ev.target.closest('[data-shdel]');
      if (sh) {
        const q = this._searchHist[+sh.dataset.shdel];
        if (q === undefined) return;
        this._searchHist.splice(+sh.dataset.shdel, 1);
        this._ws({ type: 'sosac/search_history_delete', query: q }).catch(() => {});
        this._renderSearchResults();
        return;
      }
      if (ev.target.closest('.sh-clear')) {
        this._searchHist = [];
        this._ws({ type: 'sosac/search_history_clear' }).catch(() => {});
        this._renderSearchResults();
        return;
      }
      const shq = ev.target.closest('[data-shq]');
      if (shq) {
        const q = this._searchHist[+shq.dataset.shq];
        if (q === undefined) return;
        this._search = q;
        const input = this._root.querySelector('.search-input');
        if (input) input.value = q;
        this._rememberSearch(q);
        this._searchNow(q);
        return;
      }
      const el = ev.target.closest('[data-idx]');
      if (el) {
        const item = this._items[+el.dataset.idx];
        if (item) {
          if (this._view === 'search') this._rememberSearch(this._search);
          this._open(item);
        }
        return;
      }
      const stop = ev.target.closest('.mini-stop');
      if (stop) { stopPlayback(); return; }
      const show = ev.target.closest('.mini-show');
      if (show) {
        const st = store();
        if (st.overlay) st.overlay.style.display = 'flex';
        this._view = 'player';
        this._render();
      }
    });
    this._root.addEventListener('input', (ev) => {
      if (ev.target.classList.contains('search-input')) {
        this._search = ev.target.value;
        clearTimeout(this._searchT);
        if (this._stack.length) { this._stack = []; this._renderNav(); }
        const q = this._search.trim();
        if (q.length >= 3) {
          this._searchT = setTimeout(() => this._searchNow(q), 500);
        } else {
          this._items = [];
          this._renderSearchResults();   // zpět na nedávná hledání
        }
      }
    });
    this._root.addEventListener('keydown', (ev) => {
      // položky jsou ovladatelné klávesnicí (Enter / mezerník)
      if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches &&
          ev.target.matches('[data-idx],[data-shq]')) {
        ev.preventDefault();
        ev.target.click();
        return;
      }
      if (ev.key === 'Enter' && ev.target.classList.contains('search-input')) {
        clearTimeout(this._searchT);
        const q = ev.target.value.trim();
        if (q.length >= 3) { this._rememberSearch(q); this._searchNow(q); }
      }
    });
  }

  _tpl() {
    return `
    <style>
      :host { display:block; }
      ha-card { position:relative; overflow:hidden; container-type:inline-size;
        --sc-a1:#f2680c; --sc-a2:#d4381c;
        --sc-grad:linear-gradient(135deg,var(--sc-a1),var(--sc-a2));
        --sc-surface:var(--secondary-background-color,#22222c);
        --sc-text:var(--primary-text-color,#eee);
        --sc-dim:var(--secondary-text-color,#999);
        --sc-line:var(--divider-color,rgba(255,255,255,.12));
        --sc-font:var(--ha-font-family-body,Roboto,system-ui,sans-serif);
        font-family:var(--sc-font); color:var(--sc-text); }
      button { font-family:inherit; }
      :focus-visible { outline:2px solid var(--sc-a1); outline-offset:2px; border-radius:8px; }

      .header { display:flex; align-items:center; gap:10px; padding:14px 16px 4px; }
      .mark { width:28px; height:28px; border-radius:8px; background:var(--sc-grad);
        display:flex; align-items:center; justify-content:center; color:#fff; flex:none;
        box-shadow:0 2px 10px rgba(242,104,12,.35); }
      .title { font:600 18px/1.2 var(--sc-font); flex:1; letter-spacing:.1px; }

      .tabs { display:flex; gap:4px; margin:10px 12px 0; padding:4px; border-radius:14px;
        background:var(--sc-surface); }
      .tab { flex:1; display:flex; align-items:center; justify-content:center; gap:6px;
        padding:8px 6px; border:none; border-radius:10px; background:none; cursor:pointer;
        color:var(--sc-dim); font:500 13px/1 var(--sc-font); transition:background .15s,color .15s; }
      .tab:hover { color:var(--sc-text); }
      .tab.active { background:var(--sc-grad); color:#fff; box-shadow:0 2px 10px rgba(242,104,12,.35); }
      @container (max-width:430px) { .tab span { display:none; } .tab { padding:10px 6px; } }

      .nav { display:flex; align-items:center; gap:10px; padding:10px 14px 0; }
      .nav:empty { display:none; }
      .pill { display:inline-flex; align-items:center; gap:6px; padding:6px 12px 6px 8px; cursor:pointer;
        border:1px solid var(--sc-line); border-radius:16px; background:none; color:var(--sc-text);
        font:500 13px/1 var(--sc-font); }
      .pill:hover { background:var(--sc-surface); }
      .crumbs { color:var(--sc-dim); font-size:13px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }

      .list { box-sizing:border-box; padding:12px 14px 14px; max-height:70vh; overflow-y:auto; overscroll-behavior:contain;
        scrollbar-width:thin; scrollbar-color:var(--sc-line) transparent; }

      .searchbox { position:relative; margin-bottom:12px; }
      .searchbox .ic { position:absolute; left:12px; top:50%; transform:translateY(-50%); color:var(--sc-dim); display:flex; }
      .search-input { width:100%; box-sizing:border-box; height:42px; padding:0 14px 0 40px; border-radius:21px;
        border:1px solid var(--sc-line); background:var(--sc-surface); color:var(--sc-text);
        font:400 15px var(--sc-font); outline:none; transition:border-color .15s,box-shadow .15s; }
      .search-input:focus { border-color:var(--sc-a1); box-shadow:0 0 0 3px rgba(242,104,12,.22); }

      /* plakáty */
      .grid { display:grid; gap:16px 12px; grid-template-columns:repeat(auto-fill,minmax(118px,1fr)); }
      .item { position:relative; cursor:pointer; border-radius:12px; outline-offset:4px; }
      .poster { position:relative; border-radius:12px; overflow:hidden; aspect-ratio:2/3;
        background:var(--sc-surface); box-shadow:0 2px 8px rgba(0,0,0,.28);
        transition:transform .18s ease, box-shadow .18s ease; }
      .poster img { width:100%; height:100%; object-fit:cover; display:block; transition:opacity .2s; }
      .item:hover .poster, .item:focus-visible .poster { transform:translateY(-3px); box-shadow:0 8px 20px rgba(0,0,0,.4); }
      .playhint { position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
        color:#fff; opacity:0; background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.55)); transition:opacity .18s; }
      .item:hover .playhint, .item:focus-visible .playhint { opacity:1; }
      .playhint svg { filter:drop-shadow(0 2px 6px rgba(0,0,0,.6)); }
      .chip { position:absolute; bottom:6px; padding:2px 7px; border-radius:9px; color:#fff;
        font:600 11px/1.5 var(--sc-font); background:rgba(10,10,18,.72); backdrop-filter:blur(4px); }
      .chip.r { left:6px; display:flex; align-items:center; gap:3px; }
      .chip.r svg { color:#ffcc4d; }
      .chip.q { right:6px; }
      .chip.s { left:6px; top:6px; bottom:auto; background:var(--sc-grad); }
      .cap { padding:8px 2px 0; }
      .cap .t { font:600 13px/1.3 var(--sc-font); color:var(--sc-text); display:-webkit-box;
        -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
      .cap .m { font:400 12px/1.3 var(--sc-font); color:var(--sc-dim); margin-top:2px; }

      /* zhlédnuto / další */
      .eye { position:absolute; right:6px; top:6px; z-index:2; display:flex; padding:5px; border:none;
        border-radius:50%; cursor:pointer; color:#fff; background:rgba(10,10,18,.65);
        backdrop-filter:blur(4px); opacity:0; transition:opacity .15s; }
      .item:hover .eye, .item:focus-within .eye, .ep:hover .eye, .ep:focus-within .eye { opacity:1; }
      .item.watched .eye, .ep.watched .eye { opacity:1; background:var(--sc-grad); }
      .item.watched .poster img { opacity:.4; }
      .item.watched .cap .t { color:var(--sc-dim); }
      @media (hover:none) { .eye { opacity:1; } }
      @media (pointer:coarse) { .eye { padding:9px; } .icon-btn { padding:10px; } .pill { padding:9px 14px 9px 10px; } }
      .item.next .poster { box-shadow:0 0 0 2px var(--sc-a1), 0 6px 20px rgba(242,104,12,.4); }
      .tag { position:absolute; left:6px; top:6px; z-index:1; padding:3px 8px; border-radius:10px; color:#fff;
        background:var(--sc-grad); font:600 11px/1.2 var(--sc-font); }

      /* epizody */
      .season { margin:14px 2px 6px; font:600 14px/1 var(--sc-font); color:var(--sc-text); }
      .season:first-child { margin-top:2px; }
      .ep { position:relative; display:flex; align-items:center; gap:12px; padding:6px; cursor:pointer;
        border-radius:12px; transition:background .15s; }
      .ep:hover { background:var(--sc-surface); }
      .ep .thumb { position:relative; flex:none; width:112px; aspect-ratio:16/9; border-radius:8px; overflow:hidden;
        background:var(--sc-surface); }
      .ep .thumb img { width:100%; height:100%; object-fit:cover; display:block; }
      .ep .thumb .playhint { background:rgba(0,0,0,.4); }
      .ep:hover .playhint, .ep:focus-visible .playhint { opacity:1; }
      .ep .eb { flex:1; min-width:0; }
      .ep .en { font:500 12px/1.2 var(--sc-font); color:var(--sc-dim); }
      .ep .et { font:600 14px/1.3 var(--sc-font); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
      .ep .eye { position:static; opacity:.55; flex:none; color:var(--sc-text); background:none; backdrop-filter:none; }
      .ep:hover .eye { opacity:1; }
      .ep.watched .thumb img, .ep.watched .eb { opacity:.45; }
      .ep.watched .eye { color:#fff; opacity:1; }
      .ep.next { background:linear-gradient(90deg,rgba(242,104,12,.16),rgba(212,56,28,0)); }
      .ep.next::before { content:''; position:absolute; left:0; top:8px; bottom:8px; width:3px; border-radius:2px; background:var(--sc-grad); }
      .ep .tag { position:static; flex:none; }

      /* složky, písmena, hledání v historii */
      .row { display:flex; align-items:center; gap:12px; padding:10px 8px; border-radius:12px; cursor:pointer; }
      .row:hover { background:var(--sc-surface); }
      .row .ic { color:var(--sc-dim); display:flex; }
      .row .t { flex:1; font:500 14px var(--sc-font); }
      .row .go { color:var(--sc-dim); display:flex; }
      .letters { display:grid; gap:8px; grid-template-columns:repeat(auto-fill,minmax(52px,1fr)); }
      .letter { display:flex; align-items:center; justify-content:center; height:46px; border-radius:12px; cursor:pointer;
        background:var(--sc-surface); font:600 15px var(--sc-font); transition:background .15s,color .15s; }
      .letter:hover { background:var(--sc-grad); color:#fff; }
      .sh-head { display:flex; align-items:center; justify-content:space-between; padding:0 8px 6px;
        font:600 14px var(--sc-font); }
      .link { background:none; border:none; cursor:pointer; color:var(--sc-a1); font:500 13px var(--sc-font); padding:4px 6px; }
      .icon-btn { background:none; border:none; cursor:pointer; color:var(--sc-dim); display:flex; padding:6px; border-radius:50%; }
      .icon-btn:hover { background:var(--sc-line); color:var(--sc-text); }

      .empty { padding:36px 16px; text-align:center; color:var(--sc-dim); font:400 14px/1.5 var(--sc-font); }
      .empty b { display:block; color:var(--sc-text); font:600 15px var(--sc-font); margin-bottom:4px; }
      .btn { display:inline-flex; align-items:center; gap:8px; margin-top:14px; padding:10px 18px; border:none;
        border-radius:20px; background:var(--sc-grad); color:#fff; cursor:pointer; font:600 14px var(--sc-font);
        box-shadow:0 4px 16px rgba(242,104,12,.35); }
      .btn:hover { filter:brightness(1.08); }

      /* načítání */
      .sk .poster, .sk .t { background:linear-gradient(90deg,var(--sc-surface) 25%,var(--sc-line) 50%,var(--sc-surface) 75%);
        background-size:200% 100%; animation:sc-shimmer 1.3s linear infinite; }
      .sk .t { height:12px; border-radius:6px; margin-top:2px; width:80%; }
      .sk { cursor:default; }
      @keyframes sc-shimmer { to { background-position:-200% 0; } }

      .mini { display:flex; align-items:center; gap:12px; padding:10px 14px; border-top:1px solid var(--sc-line);
        cursor:pointer; background:linear-gradient(90deg,rgba(242,104,12,.12),rgba(212,56,28,0)); }
      .mini .ic { width:32px; height:32px; border-radius:50%; background:var(--sc-grad); color:#fff;
        display:flex; align-items:center; justify-content:center; flex:none; }
      .mini .t { flex:1; min-width:0; font:600 13px var(--sc-font); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
      .mini .t small { display:block; font:400 12px var(--sc-font); color:var(--sc-dim); }

      .toast { position:absolute; left:50%; bottom:16px; transform:translate(-50%,8px); max-width:calc(100% - 32px);
        background:rgba(24,24,34,.94); color:#fff; padding:9px 18px; border-radius:20px; box-shadow:0 6px 24px rgba(0,0,0,.4);
        font:500 13px var(--sc-font); opacity:0; transition:opacity .2s,transform .2s; pointer-events:none; }
      .toast.show { opacity:1; transform:translate(-50%,0); }
      @media (prefers-reduced-motion:reduce) { * { transition:none !important; animation:none !important; } }
    </style>
    <ha-card>
      <div class="header">
        <span class="mark">${icon('play', 16)}</span>
        <div class="title">${esc(this._config?.title || 'Sosáč')}</div>
      </div>
      <div class="tabs" role="tablist">
        ${VIEWS.map((v) => `
          <button class="tab${v === this._view ? ' active' : ''}" role="tab" data-view="${v}" title="${VIEW_TITLES[v]}">
            ${icon(TAB_ICONS[v], 18)}<span>${VIEW_TITLES[v]}</span>
          </button>`).join('')}
      </div>
      <div class="nav"></div>
      <div class="list"></div>
      <div class="toast" role="status" aria-live="polite"></div>
    </ha-card>`;
  }

  _skeleton(n = 12) {
    return `<div class="grid">${Array.from({ length: n }, () =>
      '<div class="item sk"><div class="poster"></div><div class="cap"><div class="t"></div></div></div>').join('')}</div>`;
  }

  _render() {
    this._root.querySelectorAll('.tab').forEach((t) => {
      const on = t.dataset.view === this._view;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    this._renderNav();
    const list = this._root.querySelector('.list');
    if (this._view === 'player') {
      const st = store();
      list.innerHTML = st.nowPlaying
        ? `<div class="empty"><b>${esc(st.nowPlaying)}</b>Právě hraje
             <div><button class="btn mini-show">${icon('play', 18)} Zobrazit přehrávač</button></div></div>`
        : `<div class="empty"><b>Nic se nepřehrává</b>Vyber film nebo díl v záložce Filmy či Seriály.</div>`;
    } else if (this._view === 'search') {
      list.innerHTML = '';
      this._renderSearch();
    } else if (this._view === 'history') {
      list.innerHTML = this._skeleton(6);
      this._renderHistory();
    } else {
      this._renderList();
    }
    this._syncMini();
    this._scheduleFit();
  }

  _renderNav() {
    this._scheduleFit();   // lišta mění výšku → seznam se přepočítá po vykreslení
    const nav = this._root.querySelector('.nav');
    if (this._view === 'history') {
      nav.innerHTML = `<button class="pill" id="clear-history">Vymazat historii</button>`;
      nav.querySelector('#clear-history')?.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        await this._ws({ type: 'sosac/history_clear' }).catch(() => {});
        this._render();
      });
      return;
    }
    const inSearchDetail = this._view === 'search' && this._stack.length > 0;
    if (this._view !== 'movies' && this._view !== 'series' && !inSearchDetail) {
      nav.innerHTML = '';
      return;
    }
    const crumbs = this._stack.map((s) => esc(s.title)).join(' › ');
    nav.innerHTML = this._stack.length
      ? `<button class="pill nav-back">${icon('back', 16)} Zpět</button>
         <span class="crumbs">${crumbs}</span>`
      : '';
  }

  async _renderHistory() {
    try {
      store().ws = (p) => this._ws(p);
      const [res] = await Promise.all([
        this._ws({ type: 'sosac/history' }), loadWatched()]);
      const items = res ? res.items || [] : [];
      this._items = items.map((e) => ({
        ...e, type: 'video',
        year: new Date(e.ts).toLocaleString('cs-CZ',
          { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }),
      }));
      if (this._view === 'history') this._renderList();
    } catch (e) {
      console.error('[sosac-card] history:', e);
    }
  }

  _renderSearch() {
    const list = this._root.querySelector('.list');
    list.innerHTML = `
      <div class="searchbox">
        <span class="ic">${icon('search', 20)}</span>
        <input class="search-input" type="search" autocomplete="off"
               placeholder="Hledat film nebo seriál" aria-label="Hledat film nebo seriál"
               value="${esc(this._search)}">
      </div>
      <div class="results"></div>`;
    this._renderSearchResults();
  }

  // pod vyhledávacím polem: nedávná hledání (krátký dotaz) nebo výsledky
  _renderSearchResults() {
    const box = this._root.querySelector('.list .results');
    if (!box) return;
    if (this._search.trim().length >= 3) {
      this._renderItems(box);
      return;
    }
    const hist = this._searchHist || [];
    if (!hist.length) {
      box.innerHTML = `<div class="empty"><b>Co si dnes pustíš?</b>
        Napiš aspoň 3 znaky. Poslední hledání se zobrazí tady.</div>`;
      return;
    }
    box.innerHTML = `
      <div class="sh-head"><span>Nedávná hledání</span>
        <button class="link sh-clear">Vymazat</button></div>` +
      hist.map((q, i) => `
        <div class="row" data-shq="${i}" tabindex="0" role="button">
          <span class="ic">${icon('history', 20)}</span>
          <span class="t">${esc(q)}</span>
          <button class="icon-btn" data-shdel="${i}" title="Odebrat z historie" aria-label="Odebrat z historie">${icon('close', 16)}</button>
        </div>`).join('');
  }

  _renderList() {
    const list = this._root.querySelector('.list');
    if (this._view === 'search') {
      // input nechat být (jinak by při psaní ztratil fokus), měnit jen výsledky
      if (list.querySelector('.search-input')) this._renderSearchResults();
      else this._renderSearch();
      return;
    }
    list.innerHTML = '';
    this._renderItems(list);
  }

  // zhlédnuté se změnily → překreslit se zachováním scrollu
  _refreshMarks() {
    const st = store();
    if (this._seenVer === st.watchedVer) return;
    this._seenVer = st.watchedVer;
    if (!this._root || this._view === 'player') return;
    const list = this._root.querySelector('.list');
    if (!list || !list.querySelector('[data-vid]')) return;
    const top = list.scrollTop;
    if (this._view === 'search') this._renderSearchResults();
    else { list.innerHTML = ''; this._renderItems(list); }
    list.scrollTop = top;
  }

  // v seznamu epizod odroluje k dalšímu nezhlédnutému dílu
  _scrollToNext() {
    const list = this._root.querySelector('.list');
    const el = list && list.querySelector('.item.next');
    if (!el) return;
    list.scrollTop += el.getBoundingClientRect().top - list.getBoundingClientRect().top - 40;
  }

  _emptyHtml() {
    const q = (this._search || '').trim();
    if (this._view === 'search') {
      return `<div class="empty"><b>Nic jsme nenašli</b>K „${esc(q)}“ nic nesedí. Zkus kratší nebo anglický název.</div>`;
    }
    if (this._view === 'history') {
      return `<div class="empty"><b>Historie je prázdná</b>Spusť film nebo díl a objeví se tady.</div>`;
    }
    return `<div class="empty"><b>Tady nic není</b>Zkus jinou kategorii.</div>`;
  }

  _eyeBtn(i, watched) {
    return `<button class="eye" data-eye="${esc(i.id)}"
      title="${watched ? 'Označit jako nezhlédnuté' : 'Označit jako zhlédnuté'}"
      aria-label="${watched ? 'Označit jako nezhlédnuté' : 'Označit jako zhlédnuté'}">${
        icon(watched ? 'check' : 'eye', 16)}</button>`;
  }

  _renderItems(container) {
    const items = this._items || [];
    if (!items.length) { container.innerHTML = this._emptyHtml(); return; }
    const dirs = items.filter((i) => i.type === 'dir');
    const media = items.filter((i) => i.type !== 'dir');
    const watched = store().watched;
    this._seenVer = store().watchedVer;
    // seznam epizod: zvýrazni první nezhlédnutý díl po posledním zhlédnutém
    let nextId = null;
    const eps = items.filter(isEpisode);
    const allEpisodes = eps.length && eps.length === media.length;
    if (allEpisodes) {
      let last = -1;
      eps.forEach((e, n) => { if (watched.has(e.id)) last = n; });
      const cand = eps.slice(last + 1).find((e) => !watched.has(e.id));
      if (cand && last >= 0) nextId = cand.id;
    }
    const idx = (i) => items.indexOf(i);
    let html = '';

    if (dirs.length) {
      if (dirs.every((d) => d.title.length <= 3)) {
        html += `<div class="letters">${dirs.map((i) =>
          `<div class="letter" data-idx="${idx(i)}" tabindex="0" role="button">${esc(i.title)}</div>`).join('')}</div>`;
      } else {
        html += dirs.map((i) => `
          <div class="row" data-idx="${idx(i)}" tabindex="0" role="button">
            <span class="ic">${icon('folder', 20)}</span>
            <span class="t">${esc(i.title)}</span>
            <span class="go">${icon('chevron', 20)}</span>
          </div>`).join('');
      }
    }

    if (allEpisodes) {
      let season = null;
      html += media.map((i) => {
        const w = watched.has(i.id);
        const head = i.season !== season
          ? `<div class="season">Série ${i.season}</div>` : '';
        season = i.season;
        const name = (i.title.match(/^\d+x\d+ - (.*)$/) || [])[1] || '';
        const isNext = i.id === nextId;
        return `${head}
          <div class="ep${w ? ' watched' : ''}${isNext ? ' next' : ''}" data-idx="${idx(i)}" data-vid="${esc(i.id)}"
               tabindex="0" role="button">
            <div class="thumb">
              ${i.img ? `<img src="${esc(i.img)}" loading="lazy" alt="">` : ''}
              <span class="playhint">${icon('play', 28)}</span>
            </div>
            <div class="eb"><div class="en">Díl ${i.episode}</div><div class="et">${esc(name || i.title)}</div></div>
            ${isNext ? '<span class="tag">Další</span>' : ''}
            ${this._eyeBtn(i, w)}
          </div>`;
      }).join('');
    } else if (media.length) {
      html += `<div class="grid">` + media.map((i) => {
        const w = watched.has(i.id);
        const isNext = i.id && i.id === nextId;
        const ph = `data:image/svg+xml,${encodeURIComponent(
          `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 150'><rect width='100' height='150' fill='#2b2b38'/>
            <text x='50' y='80' fill='#8a889c' font-size='11' text-anchor='middle' font-family='sans-serif'>${esc(i.title).slice(0, 18)}</text></svg>`)}`;
        return `
        <div class="item${w ? ' watched' : ''}${isNext ? ' next' : ''}" data-idx="${idx(i)}"
             ${i.id ? `data-vid="${esc(i.id)}"` : ''} tabindex="0" role="button">
          <div class="poster">
            <img src="${i.img ? esc(i.img) : ph}" loading="lazy" alt="">
            <span class="playhint">${icon(i.type === 'series' ? 'series' : 'play', 34)}</span>
            ${i.type === 'series' ? '<span class="chip s">Seriál</span>' : ''}
            ${i.rating ? `<span class="chip r">${icon('star', 11)}${esc(i.rating)}</span>` : ''}
            ${i.quality ? `<span class="chip q">${esc(String(i.quality).toUpperCase())}</span>` : ''}
            ${i.id && i.type === 'video' ? this._eyeBtn(i, w) : ''}
            ${isNext ? '<span class="tag">Další</span>' : ''}
          </div>
          <div class="cap">
            <div class="t">${esc(i.title)}</div>
            ${i.year ? `<div class="m">${esc(i.year)}</div>` : ''}
          </div>
        </div>`;
      }).join('') + '</div>';
    }
    container.innerHTML = html;
  }

  _syncMini() {
    // spodní lišta "právě hraje" — jen mimo pohled player
    const card = this._root.querySelector('ha-card');
    let mini = this._root.querySelector('.mini');
    const st = store();
    if (st.nowPlaying && this._view !== 'player') {
      if (!mini) {
        mini = document.createElement('div');
        mini.className = 'mini';
        card.appendChild(mini);
      }
      const playing = st.video && !st.video.paused;
      mini.innerHTML = `
        <span class="ic">${icon(playing ? 'pause' : 'play', 18)}</span>
        <span class="t mini-show">${esc(st.nowPlaying)}<small>${playing ? 'Právě hraje' : 'Pozastaveno'}</small></span>
        <button class="icon-btn mini-stop" title="Zastavit" aria-label="Zastavit">${icon('close', 18)}</button>`;
    } else if (mini) {
      mini.remove();
    }
    this._scheduleFit();
  }

  // Seznam vyplní prostor od svého začátku až k dolnímu okraji obrazovky
  // (a nechá místo pro lištu „právě hraje“). Přepočítá se při scrollu a resize.
  _fitList() {
    const list = this._root && this._root.querySelector('.list');
    if (!list || !this.isConnected) return;
    const top = list.getBoundingClientRect().top;
    const mini = this._root.querySelector('.mini');
    const h = Math.floor(window.innerHeight - top - (mini ? mini.offsetHeight : 0) - 16);
    list.style.maxHeight = `${Math.max(320, h)}px`;
  }

  _scheduleFit() {
    if (this._fitRaf) return;
    this._fitRaf = requestAnimationFrame(() => { this._fitRaf = 0; this._fitList(); });
  }

  getCardSize() { return 8; }
}

customElements.define('sosac-card', SosacCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: 'sosac-card',
  name: 'Sosáč',
  description: 'Procházení a přehrávání filmů a seriálů ze sosac.tv',
});
