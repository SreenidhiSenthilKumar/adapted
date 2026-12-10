/* Adapted: app logic: router, screens, camera, sharing, persistence. */
(function () {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const FN = window.FUNCTIONS, SP = window.SPECIES;
  // icons drawn to match the redesign (Figma, Dec 2026)
  const SV = (d, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I = Object.assign({}, window.ICON, {
    close: SV('<path d="M6 6l12 12M18 6L6 18"/>', 2.6),
    bookmark: SV('<path d="M6 3.5h12v17l-6-4.5-6 4.5z"/>', 2),
    share: SV('<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M4.5 14v5.5h15V14"/>', 2),
    filter: SV('<path d="M2.5 6h19M5.5 12h13M8 18h8"/>', 2.8),
    pin: SV('<path d="M19.5 10c0 5.5-7.5 11.5-7.5 11.5S4.5 15.5 4.5 10a7.5 7.5 0 0 1 15 0z"/><circle cx="12" cy="10" r="2.6"/>', 2.2),
    chevron: SV('<path d="M5 8.5l7 7 7-7"/>', 3),
    chevronR: SV('<path d="M9 5l7 7-7 7"/>', 3),
    zap: SV('<path d="M13 2.5L4.5 13.5h7l-1 8 8.5-11h-7z"/>', 2.2),
    flip: SV('<path d="M21 4v6h-6M3 20v-6h6"/><path d="M5.1 9A8 8 0 0 1 18.3 6.3L21 9M3 15l2.7 2.7A8 8 0 0 0 18.9 15"/>', 2.4),
    // the one globe icon used everywhere (nav bar and buttons): an equator and one curved meridian
    globe: SV('<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.6 2.8 3.9 6 3.9 9.5s-1.3 6.7-3.9 9.5c-2.6-2.8-3.9-6-3.9-9.5s1.3-6.7 3.9-9.5z"/>', 1.8),
    upRight: SV('<path d="M7 17L17 7M9 7h8v8"/>', 2.4),
    search: SV('<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/>', 2.4),
    camera: SV('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', 2),
    trash: SV('<path d="M4 6.5h16M9.5 6.5V4h5v2.5M6.5 6.5l1 13.5h9l1-13.5M10 10.5v6M14 10.5v6"/>', 2),
  });
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const APP = $('#app');

  /* ================= Store ================= */
  const KEY = 'adapted.v1';
  function freshState() {
    return {
      library: window.SEED_LIBRARY.map((x) => Object.assign({ ideas: [], shared: null, bookmarked: false, photo: null, note: '', noteEdited: null }, x)),
      community: [],
      saved: [], // bookmarked community pins
      pinNotes: {}, // your private notes on community pins, by pin id
      seq: 12,
    };
  }
  function loadState() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.library)) { if (!Array.isArray(s.saved)) s.saved = []; if (!s.pinNotes || typeof s.pinNotes !== 'object') s.pinNotes = {}; return s; } } catch (e) { /* ignore */ }
    return freshState();
  }
  let state = loadState();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) {
      // storage full: drop the oldest photos and retry
      const withPhotos = state.library.filter((x) => x.photo).sort((a, b) => a.date.localeCompare(b.date));
      if (withPhotos.length) { withPhotos[0].photo = null; save(); toast('Storage full, so the oldest photo was removed'); }
    }
  }

  const ui = {
    mode: 'community',
    selMine: null,
    selComm: null,
    lib: { q: '', sort: 'new' },
  };

  /* ================= Helpers ================= */
  const sp = (id) => SP[id] || SP.lotus;
  const findItem = (id) => state.library.find((x) => x.id === id);
  const allCommunity = () => window.COMMUNITY.concat(state.community.map((p) => {
    if (!p.date) p.date = (state.library.find((x) => x.id === p.fromId) || {}).date || new Date().toISOString().slice(0, 19);
    return p;
  }));
  const findPin = (cid) => allCommunity().find((p) => p.id === cid);
  // take your shared pin for a find off the community globe (the find stays in your library)
  function unpin(fromId) {
    const pin = state.community.find((p) => p.fromId === fromId);
    if (!pin) return;
    state.community = state.community.filter((p) => p !== pin);
    state.saved = state.saved.filter((c) => c !== pin.id);
    delete state.pinNotes[pin.id];
    if (ui.selComm === pin.id) ui.selComm = null;
  }
  // delete one of your finds, and its pin on the community globe if you shared it
  function deleteFind(id) {
    const i = state.library.findIndex((x) => x.id === id);
    if (i >= 0) state.library.splice(i, 1);
    unpin(id);
    if (ui.selMine === id) ui.selMine = null;
    save();
  }
  // destructive buttons ask twice: the first tap turns the button coral and asks again
  function armed(el, ask) {
    if (el.dataset.armed) return true;
    el.dataset.armed = '1';
    el.lastChild.textContent = ask;
    el.classList.replace('night', 'coral');
    return false;
  }
  // function colour that reads on the dark base (plum → lavender)
  const accent = (fnKey) => (fnKey === 'thermal' ? '#F2D9FB' : FN[fnKey].color);
  // a card filled with the function colour (dark text, or lavender on plum)
  const fill = (fnKey) => `background:${FN[fnKey].color};color:${fnKey === 'thermal' ? '#F2D9FB' : '#3E211E'}`;
  // readable text colour on a given background
  const inkOn = (hex) => { const n = parseInt(hex.replace('#', '').slice(0, 6), 16); const l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; return l > 0.55 ? '#3E211E' : '#F7F7F7'; };
  // a lone pin on a small map must not vanish into land of the same colour
  const pinOn = (c, theme) => (theme === 'community' && c === '#F2F074' ? '#5E1C3F' : theme === 'mine' && c === '#5E1C3F' ? '#F059A0' : c);
  const isPin = (o) => /^(c|u)-/.test(String(o.id));
  const saved = (cid) => state.saved.includes(cid);
  const marked = (o) => (isPin(o) ? saved(o.id) : !!o.bookmarked);
  const countText = (n, one = 'find', many = 'finds') => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

  // profile icon: a person (head and shoulders) on the mint circle, as drawn in the redesign
  const avatarSVG = () => `<svg viewBox="0 0 64 64" aria-hidden="true"><circle class="av-bg" cx="32" cy="32" r="32"/><g class="av-fg"><circle cx="32" cy="26.5" r="12.5"/><circle cx="31.6" cy="64" r="22.3"/></g></svg>`;

  const stock = (speciesId) => (window.PHOTOS || {})[speciesId] || null;
  const photoSrc = (obj) => obj.photo || (stock(obj.species) || {}).src || null;
  function photoHTML(obj, cls) {
    const s = sp(obj.species), src = photoSrc(obj);
    const inner = src ? `<img class="fade" src="${src}" alt="${esc(s.name)}" loading="lazy" decoding="async" onload="this.classList.add('in')" onerror="this.classList.add('in')">` : '';
    return `<div class="photo ${cls || ''}" style="background:${s.tone}">${inner}</div>`;
  }

  /* One card for finds and community pins: name, date, place, photo, bookmark.
     Cards take turns through the redesign's colours, in the order drawn in Figma. */
  const CARD_TONES = ['#9BECF5', '#F2F074', '#F059A0', '#B4F8B4', '#F2D9FB', '#CEDE78'];
  // bookmark button [background, icon] for each card colour above, so every card has its own pair
  const BM_TONES = [['#F26245', '#F2F074'], ['#5E1C3F', '#F059A0'], ['#3E211E', '#B4F8B4'], ['#F059A0', '#F2F074'], ['#9BECF5', '#5E1C3F'], ['#3E211E', '#F2D9FB']];
  function cardHTML(o, i) {
    const s = sp(o.species), pin = isPin(o), key = pin ? 'cid' : 'id';
    return `<article class="card" style="background:${CARD_TONES[(i || 0) % CARD_TONES.length]};--bm:${BM_TONES[(i || 0) % BM_TONES.length][0]};--bm-ic:${BM_TONES[(i || 0) % BM_TONES.length][1]};animation-delay:${Math.min(i || 0, 8) * 30}ms" role="button" tabindex="0"
        data-act="${pin ? 'open-pin' : 'open-find'}" data-${key}="${o.id}" data-pin="${o.id}" aria-label="${esc(s.name)}">
      ${bmHTML(o)}
      <b class="nm">${esc(s.name)}</b>
      <span class="dt">${fmtDate(o.date)}</span>
      <span class="place">${esc(o.place)}</span>
      ${photoHTML(o)}
    </article>`;
  }
  function bmHTML(o) {
    const on = marked(o), key = isPin(o) ? 'cid' : 'id';
    // bookmark drawn as in the Figma card: 11 x 14, thin yellow outline
    return `<span class="bm ${on ? 'on' : ''}" role="button" tabindex="0" data-act="bookmark" data-${key}="${o.id}" aria-label="Bookmark" aria-pressed="${on}"><svg viewBox="0 0 12 15" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M1 1h10v13L6 10.2 1 14z"/></svg></span>`;
  }
  const d = (iso) => new Date(iso);
  const fmtDay = (iso) => `${d(iso).getDate()} ${MONTHS[d(iso).getMonth()]}`;
  const fmtDate = (iso) => `${fmtDay(iso)} ${d(iso).getFullYear()}`;
  const fmtTime = (iso) => d(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const fmtFull = (iso) => `${fmtDay(iso)} ${d(iso).getFullYear()} at ${fmtTime(iso)}`;
  const isToday = (iso) => d(iso).toDateString() === new Date().toDateString();
  const fmtCoord = (lat, lon) => `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'W'}`;
  function km(a, b) {
    const R = 6371, toR = Math.PI / 180;
    const dLat = (b.lat - a.lat) * toR, dLon = (b.lon - a.lon) * toR;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function placeName(lat, lon) {
    let best = null, bd = 3;
    for (const p of window.PLACES.concat(window.COMMUNITY.map((c) => ({ name: c.place, lat: c.lat, lon: c.lon })))) {
      const dd = km({ lat, lon }, p);
      if (dd < bd) { bd = dd; best = p.name; }
    }
    return best || fmtCoord(lat, lon);
  }
  const libSorted = () => state.library.slice().sort((a, b) => b.date.localeCompare(a.date));

  /* ---------- Micro interactions ---------- */
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // a light tick on phones that support it (Android); does nothing elsewhere
  const buzz = (ms = 8) => { try { if (navigator.vibrate && !calm()) navigator.vibrate(ms); } catch (e) { /* ignore */ } };
  // replay a one-off animation class (e.g. the bookmark pop)
  function replay(el, cls = 'pop') { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  // Nav globe turns on its axis: the outline and equator stay still while the meridians slide
  // across, narrowing towards the edge and fading in from the far side, like a real globe.
  // Meridians are the icon's own curved line scaled sideways, so it ends exactly on the usual icon.
  const MER0 = Math.asin(3.9 / 9.5); // the icon's meridians sit at this longitude either side of centre
  const merD = (lam) => {
    const k = (9.5 * Math.sin(lam)) / 3.9, f = (v) => (v * k).toFixed(2);
    return `M12 2.5c${f(2.6)} 2.8 ${f(3.9)} 6 ${f(3.9)} 9.5s${f(-1.3)} 6.7 ${f(-3.9)} 9.5`;
  };
  // a small animation on each icon button when tapped, suited to its icon: [class, ms to wait
  // before acting, for buttons that leave the page]. The nav bar icons have their own (tab clicks).
  const FX = {
    back: ['fx-turn', 200], 'kept-close': ['fx-turn', 200], 'cam-close': ['fx-turn', 200],
    'sheet-close': ['fx-turn', 0], 'f-reset': ['fx-turn', 0],
    'globe-filter': ['fx-eq', 0], filters: ['fx-eq', 0], locate: ['fx-drop', 0], sort: ['fx-nod', 0],
    'share-native': ['fx-up', 0], 'share-community': ['fx-shoot', 0], 'cam-torch': ['fx-flicker', 0],
    'cam-flip': ['fx-flip', 0], 'reset-data': ['fx-flip', 0], scan: ['fx-snap', 260], 'cam-add': ['fx-nudge', 0],
  };
  function iconFx(el) {
    if (calm() || !el.querySelector('svg')) return 0;
    const act = el.dataset.act;
    if (act === 'see-globe' || act === 'see-pin') { spinGlobe(el, 650); return 420; }
    const fx = FX[act];
    if (!fx) return 0;
    replay(el, fx[0]);
    return fx[1];
  }
  function spinGlobe(btn, dur = 1100) {
    const svg = btn.querySelector('svg');
    if (!svg || calm()) return;
    cancelAnimationFrame(svg._raf);
    let g = svg.querySelector('.mers');
    if (!g) {
      svg.querySelector('path').setAttribute('d', 'M2.5 12h19'); // keep just the equator here
      g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('class', 'mers');
      svg.appendChild(g);
    }
    const step = 2 * MER0, total = 8 * step, edge = (66 * Math.PI) / 180, soft = (26 * Math.PI) / 180;
    const t0 = performance.now();
    const frame = (t) => {
      const k = Math.min(1, (t - t0) / dur), rot = total * (1 - Math.pow(1 - k, 3));
      let html = '';
      for (let i = -12; i <= 12; i++) {
        const lam = -MER0 + i * step + rot, a = Math.abs(lam);
        if (a >= edge) continue;
        html += `<path d="${merD(lam)}" stroke-opacity="${Math.min(1, (edge - a) / soft).toFixed(2)}"/>`;
      }
      g.innerHTML = html;
      if (k < 1) svg._raf = requestAnimationFrame(frame);
    };
    svg._raf = requestAnimationFrame(frame);
  }

  // "35 Pins" counts up or down to the new number instead of jumping
  const counted = {};
  function countTo(el, n) {
    const from = counted[el.id];
    counted[el.id] = n;
    cancelAnimationFrame(el._raf);
    if (from == null || from === n || calm()) { el.textContent = pinsTitle(n); return; }
    const t0 = performance.now(), dur = 450;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = pinsTitle(Math.round(from + (n - from) * e));
      if (k < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
  }

  // Mine / Community: the mint pill slides to the chosen side. It starts from where it last was,
  // so it also slides when the library redraws its header.
  let segAt = null;
  const segPut = (seg, p) => { seg.style.setProperty('--sx', p.x + 'px'); seg.style.setProperty('--sw', p.w + 'px'); };
  // snap the pill onto the chosen button with no slide (used when the words change width,
  // e.g. once ABC Areal has loaded, or the screen is shown again)
  function snapSeg(seg) {
    const on = seg.querySelector('button.on');
    if (!on || !on.offsetWidth) return;
    seg.classList.add('still');
    segPut(seg, (segAt = { x: on.offsetLeft, w: on.offsetWidth }));
    void seg.offsetWidth;
    seg.classList.remove('still');
  }
  const segRO = window.ResizeObserver ? new ResizeObserver((es) => es.forEach((e) => {
    const b = e.target, seg = b.closest('.seg');
    if (!seg || b.offsetWidth === b._w) return; // only react to a real change in width
    b._w = b.offsetWidth;
    snapSeg(seg);
  })) : null;
  function placeSeg(seg) {
    const on = seg && seg.querySelector('button.on');
    if (on) seg.classList.toggle('is-mine', on.dataset.mode === 'mine');
    if (!on || !on.offsetWidth) return;
    if (!seg._watched) {
      seg._watched = true;
      if (segRO) seg.querySelectorAll('button').forEach((b) => { b._w = b.offsetWidth; segRO.observe(b); });
    }
    const to = { x: on.offsetLeft, w: on.offsetWidth };
    if (!seg.classList.contains('ready')) {
      seg.classList.add('still', 'ready');
      segPut(seg, segAt || to);
      void seg.offsetWidth;
      seg.classList.remove('still');
    }
    segPut(seg, to);
    segAt = to;
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => $$('.seg.ready').forEach(snapSeg));

  let toastT;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* Location (falls back to Brooklyn Botanic Garden) */
  let lastLoc = null;
  function getLocation(timeout = 5000) {
    const home = { lat: window.HOME.lat, lon: window.HOME.lon, real: false };
    return new Promise((res) => {
      if (!navigator.geolocation) return res(lastLoc || home);
      let done = false;
      const t = setTimeout(() => { if (!done) { done = true; res(lastLoc || home); } }, timeout);
      navigator.geolocation.getCurrentPosition(
        (p) => { if (done) return; done = true; clearTimeout(t); lastLoc = { lat: p.coords.latitude, lon: p.coords.longitude, real: true }; res(lastLoc); },
        () => { if (done) return; done = true; clearTimeout(t); res(lastLoc || home); },
        { enableHighAccuracy: false, timeout, maximumAge: 300000 }
      );
    });
  }

  async function nativeShare(title, text) {
    try {
      if (navigator.share) { await navigator.share({ title, text }); return; }
      await navigator.clipboard.writeText(`${title}\n${text}`);
      toast('Copied to clipboard');
    } catch (e) { /* cancelled */ }
  }

  /* ================= Router ================= */
  const stack = [];
  let current = null;
  const TABS = { globe: 'globe', library: 'library' };

  function go(name, params, opts) {
    opts = opts || {};
    if (current && current.name === 'detail') current.params = Object.assign({}, current.params, { _y: $('#s-detail').scrollTop });
    if (opts.reset) stack.length = 0;
    else if (current && !opts.replace) stack.push(current);
    show(name, params || {}, false);
  }
  function back(fallback) {
    const prev = stack.pop();
    if (prev) show(prev.name, prev.params, true);
    else show(fallback || 'globe', {}, true);
  }
  function show(name, params, isBack) {
    if (current && current.name === 'camera' && name !== 'camera') Cam.stop();
    closeSheet();
    current = { name, params };
    $$('.screen').forEach((s) => s.classList.toggle('active', s.id === 's-' + name));
    const tb = $('#tabbar');
    tb.classList.toggle('show', !!TABS[name]);
    $$('#tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    if (RENDER[name]) RENDER[name](params, isBack);
  }
  // the Mine / Community switch is shared by the globe and the library
  const segHTML = () => `<div class="seg${ui.mode === 'mine' ? ' is-mine' : ''}" role="tablist">${['mine', 'community'].map((m) => `<button data-mode="${m}" role="tab" class="${ui.mode === m ? 'on' : ''}" aria-selected="${ui.mode === m}">${m === 'mine' ? 'Mine' : 'Community'}</button>`).join('')}</div>`;
  const pinsTitle = (n) => `${n.toLocaleString('en-US')} ${n === 1 ? 'Pin' : 'Pins'}`;

  /* ================= Globe ================= */
  let gmap = null;

  // Mine is the same globe as Community, just limited to the finds you took
  function filteredMine() {
    return libSorted().filter((x) => passes('globe', x));
  }
  function minePins() {
    return filteredMine().map((x) => ({ id: x.id, lat: x.lat, lon: x.lon, color: FN[sp(x.species).fn].color, r: 8 }));
  }
  function commPins() {
    return filteredCommunity().map((p) => ({
      id: p.id, lat: p.lat, lon: p.lon, color: FN[sp(p.species).fn].color,
      r: 8, ring: !!p.mine,
    }));
  }
  function filteredCommunity() {
    return allCommunity().filter((p) => passes('globe', p))
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  function renderGlobe(params, isBack) {
    params = params || {};
    if (params.mode && !isBack) ui.mode = params.mode;
    $$('#s-globe .seg button').forEach((b) => { b.classList.toggle('on', b.dataset.mode === ui.mode); b.setAttribute('aria-selected', b.dataset.mode === ui.mode); });
    placeSeg($('#s-globe .seg'));
    if (!gmap) {
      gmap = makeMap($('#globe-map'), { topInset: 0, center: [-52, 16], zoom: 1, fit: 1, theme: ui.mode });
      gmap.onPinTap = onGlobePin;
      gmap.onMapTap = clearGlobeSelection;
      startSpin();
    }
    if (!isBack && params.focus) ui.selMine = params.focus;
    if (!isBack && params.focusPin) ui.selComm = params.focusPin;
    if (ui.selMine && !findItem(ui.selMine)) ui.selMine = null;

    refreshGlobe();
    requestAnimationFrame(() => {
      gmap.resize();
      if (isBack) return;
      if (params.c) { const [lo, la] = params.c.split(',').map(Number); gmap.setView([lo, la], +params.z || 1); return; }
      const target = ui.mode === 'mine' ? (params.focus && findItem(params.focus)) : (params.focusPin && findPin(params.focusPin));
      if (target) gmap.flyTo([target.lon, target.lat], 1.7, 1300);
      else if (params.mode && gmap.zoom > 3) gmap.flyTo([gmap.center[0], 16], 1, 1100);
    });
  }

  function refreshGlobe() {
    if (!gmap) return;
    $('#s-globe').classList.toggle('is-mine', ui.mode === 'mine');
    gmap.setTheme(ui.mode);
    if (ui.mode === 'mine') gmap.setPins(minePins(), ui.selMine);
    else gmap.setPins(commPins(), ui.selComm);
    renderGlobePanel();
  }

  function renderGlobePanel() {
    refreshGlobeFilters();
    const mine = ui.mode === 'mine';
    const list = mine ? filteredMine() : filteredCommunity();
    countTo($('#globe-title'), list.length);
    const panel = $('#globe-panel');
    const selId = mine ? ui.selMine : ui.selComm;
    const sel = selId && (mine ? findItem(selId) : findPin(selId));
    // with a pin open the map grows into the space the card row used
    panel.classList.toggle('sel', !!sel);
    if (sel) {
      // a tapped pin: one wide card with what it does
      const s = sp(sel.species), pin = isPin(sel);
      panel.innerHTML = `
        <article class="g-sel" role="button" tabindex="0"
            data-act="${pin ? 'open-pin' : 'open-find'}" data-${pin ? 'cid' : 'id'}="${sel.id}" aria-label="${esc(s.name)}">
          ${photoHTML(sel)}
          <div class="txt">
            <b class="nm">${esc(s.name)}</b>
            <span class="dt">${fmtDate(sel.date)}</span>
            <span class="place">${esc(sel.place)}</span>
            <p class="desc">${esc(s.short)}</p>
          </div>
          ${bmHTML(sel)}
        </article>`;
      return;
    }
    const empty = mine && !state.library.length ? 'No finds yet. Scan something from nature.' : 'No pins for this filter.';
    // Learn Something New: the 12 newest pins, one card per species
    const seenSp = new Set();
    const rowList = mine ? list : list.filter((p) => !seenSp.has(p.species) && seenSp.add(p.species)).slice(0, 12);
    panel.innerHTML = `
      <h2>${mine ? 'Your Finds' : 'Learn Something New'}</h2>
      ${list.length ? `<div class="row">${rowList.map(cardHTML).join('')}</div>` : `<p class="empty">${empty}</p>`}`;
  }

  function onGlobePin(pin) {
    const cur = ui.mode === 'mine' ? ui.selMine : ui.selComm;
    if (cur === pin.id) { go('detail', ui.mode === 'mine' ? { id: pin.id } : { cid: pin.id }); return; }
    if (ui.mode === 'mine') ui.selMine = pin.id;
    else ui.selComm = pin.id;
    gmap.select(pin.id);
    renderGlobePanel();
  }
  function clearGlobeSelection() {
    if (!(ui.mode === 'mine' ? ui.selMine : ui.selComm)) return;
    if (ui.mode === 'mine') ui.selMine = null; else ui.selComm = null;
    gmap.select(null);
    renderGlobePanel();
  }

  function startSpin() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(64, now - last); last = now;
      if (current && current.name === 'globe' && !document.hidden && gmap.canSpin()) gmap.spin(dt * 0.004);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ================= Library ================= */
  function renderLibrary(params) {
    if (params && params.mode) ui.mode = params.mode;
    const scr = $('#s-library');
    const mine = ui.mode === 'mine';
    scr.innerHTML = `
      <header class="top">
        <span class="avatar" aria-hidden="true">${avatarSVG()}</span>
        ${segHTML()}
      </header>
      <h1 class="t1 count" id="lib-title"></h1>
      <div class="lib-tools">
        <label class="search">${I.search}<input id="lib-q" type="search" placeholder="${mine ? 'Search your finds' : 'Search the community'}" value="${esc(ui.lib.q)}" autocomplete="off"></label>
        <button class="sort" data-act="sort">${I.chevron}<span>Sort</span></button>
        <button class="cbtn lav" id="lib-filter-btn" data-act="filters" data-ctx="library" aria-label="Filters"></button>
      </div>
      <div class="g4 lib-grid" id="lib-grid"></div>`;
    placeSeg(scr.querySelector('.seg'));
    scr.classList.add('scroll');
    $('#lib-q').addEventListener('input', (e) => { ui.lib.q = e.target.value; refreshLibrary(); });
    refreshLibrary();
  }

  // updates everything on the library screen that depends on search / filters / sort
  function refreshLibrary() {
    const grid = $('#lib-grid');
    if (!grid) return;
    const n = activeCount('library');
    $('#lib-filter-btn').innerHTML = I.filter + badge(n);
    const list = libFiltered();
    const mine = ui.mode === 'mine';
    countTo($('#lib-title'), list.length);
    if (!list.length) {
      grid.innerHTML = `<div class="lib-empty"><h3>Nothing here yet</h3>
        <p>${!mine || state.library.length ? 'Nothing matches. Try another search or filter.' : 'Scan something from nature to start your library.'}</p>
        ${n ? `<button class="pill mint" data-act="f-reset" data-ctx="library"><span class="ic">${I.close}</span>Clear filters</button>`
            : mine ? `<button class="pill mint" data-act="scan"><span class="ic">${I.camera}</span>Scan</button>` : ''}</div>`;
      return;
    }
    grid.innerHTML = list.map(cardHTML).join('');
  }

  const matchesSearch = (x) => {
    const q = ui.lib.q.trim().toLowerCase();
    if (!q) return true;
    const s = sp(x.species);
    return `${s.name} ${s.sci} ${s.title} ${FN[s.fn].label} ${LIFE[s.life]} ${s.uses.map((u) => USES[u]).join(' ')} ${x.place} ${x.note || ''}`.toLowerCase().includes(q);
  };
  const libSource = () => (ui.mode === 'mine' ? state.library : allCommunity());
  function libFiltered() {
    const newest = (a, b) => b.date.localeCompare(a.date);
    const by = {
      new: newest,
      old: (a, b) => a.date.localeCompare(b.date),
      az: (a, b) => sp(a.species).name.localeCompare(sp(b.species).name),
      fn: (a, b) => sp(a.species).fn.localeCompare(sp(b.species).fn) || newest(a, b),
    };
    return libSource().filter((x) => matchesSearch(x) && passes('library', x)).sort(by[ui.lib.sort]);
  }

  /* ================= Detail ================= */
  // close on the left; bookmark and share on the right
  function topBar(o, closeAct) {
    return `<div class="bar">
        <button class="cbtn coral" data-act="${closeAct}" aria-label="Close">${I.close}</button>
        <div class="grp">
          <button class="cbtn cyan ${marked(o) ? 'on' : ''}" data-act="bookmark" data-${isPin(o) ? 'cid' : 'id'}="${o.id}" aria-label="Bookmark" aria-pressed="${marked(o)}">${I.bookmark}</button>
          <button class="cbtn pink" data-act="share-native" data-sp="${o.species}" aria-label="Share">${I.share}</button>
          ${!isPin(o) && closeAct === 'back' ? `<button class="cbtn lav" data-act="ask-delete" data-id="${o.id}" aria-label="Delete this find">${I.trash}</button>` : ''}
        </div>
      </div>`;
  }
  function titleBlock(o) {
    const s = sp(o.species), f = FN[s.fn];
    const second = window.LIFE_FORMS[s.life] || '';
    return `<h1 class="t1 d-title">${esc(s.name)}</h1>
      <p class="sci">${esc(s.sci)}</p>
      <div class="tags"><span class="tag" style="background:${f.color};color:${inkOn(f.color)}">${f.label}</span><span class="tag" style="background:var(--plum);color:var(--lav)">${second}</span></div>`;
  }
  const toIdea = (s) => (s.ideas[0] ? s.ideas[0][0] : s.title);
  const fromTo = (s) => `<div class="ft c2"><div><span>from</span><b>${esc(s.name)}</b></div><div><span>to</span><b>${esc(toIdea(s))}</b></div></div>`;

  let detailMap = null;
  function renderDetail(params, isBack) {
    const scr = $('#s-detail');
    const item = params.id ? findItem(params.id) : null;
    const pin = params.cid ? findPin(params.cid) : null;
    const src = item || pin;
    if (!src) { back('library'); return; }
    const s = sp(src.species), f = FN[s.fn];
    const myIdeas = item ? item.ideas || [] : [];
    // notes: on your own finds they live on the find; on community pins they are private to you
    const noteOf = item || state.pinNotes[pin.id] || { note: '' };
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

    const rows = item
      ? [['Found', item.place], ['When', fmtFull(item.date)], ['Where', fmtCoord(item.lat, item.lon)], ['Function', `${f.label}, ${f.verb}`]]
      : [['Pinned', pin.place], ['When', fmtFull(pin.date)], ['Shown as', 'Anonymous'], ['Function', `${f.label}, ${f.verb}`]];

    const here = { lat: src.lat, lon: src.lon };
    const nearby = state.library.filter((x) => x !== item && x.species !== src.species).map((x) => ({ kind: 'f', o: x }))
      .concat(allCommunity().filter((p) => p !== pin && p.species !== src.species).map((p) => ({ kind: 'c', o: p })))
      .map((n) => Object.assign(n, { km: km(here, n.o) }))
      .sort((a, b) => a.km - b.km);
    const seen = new Set(), near = [];
    for (const n of nearby) { if (seen.has(n.o.species)) continue; seen.add(n.o.species); near.push(n); if (near.length === 2) break; }
    const dist = (k) => (k < 1 ? Math.round(k * 1000) + ' m' : k < 100 ? k.toFixed(1) + ' km' : Math.round(k).toLocaleString('en-US') + ' km');

    scr.innerHTML = `
      ${topBar(src, 'back')}
      ${titleBlock(src)}
      <div class="g4 body">
        ${photoHTML(src, 'hero c4')}
        ${fromTo(s)}
        <div class="d-map c2${item ? ' map-mine' : ''}"><div id="detail-map"></div></div>

        <section class="sec record c4">
          <h2>Field record</h2>
          ${rows.map(([k, v]) => `<span class="k">${k}</span><span class="v">${esc(v)}</span>`).join('')}
        </section>

        <section class="sec mech c4">
          <h2>Mechanism</h2>
          <p>${esc(s.mechanism)}</p>
          ${s.mechanismMore ? `<p class="more">${esc(s.mechanismMore)}</p>` : ''}
          ${s.legend ? `<div class="legend">${s.legend.map(([c, t]) => `<span style="background:${c};color:${inkOn(c)}">${esc(t)}</span>`).join('')}</div>` : ''}
          ${s.mechanismMore ? `<button class="sbtn" data-act="toggle-more">Read more +</button>` : ''}
        </section>

        <section class="sec prin c4">
          <h2>Principle</h2>
          <p>${esc(s.principle)}</p>
          ${s.principleMore ? `<p class="more">${esc(s.principleMore)}</p><button class="sbtn" data-act="toggle-more">Read more +</button>` : ''}
        </section>

        <section class="sec ideas c4">
          <h2>Design ideas <span>${s.ideas.length + myIdeas.length}</span></h2>
          ${s.ideas.map(([t, dd], i) => `<div class="idea"><span class="L">${letters[i]}</span><div><b>${esc(t)}</b><p>${esc(dd)}</p></div></div>`).join('')}
          ${myIdeas.map((x, i) => `<div class="idea mine"><span class="L">${letters[s.ideas.length + i]}</span><div><b>${esc(x.t)}</b><p>${esc(x.d || 'Your idea')}</p></div></div>`).join('')}
          ${item ? `
            <button class="sbtn" data-act="add-idea">Add an idea +</button>
            <form class="inline-form" id="idea-form">
              <input name="t" placeholder="Idea title, for example a self-cleaning bike helmet" maxlength="60" required>
              <input name="d" placeholder="One line on how it works (optional)" maxlength="120">
              <div class="acts"><button class="sbtn" type="submit">Save idea</button><button class="sbtn ghost" type="button" data-act="cancel-form">Cancel</button></div>
            </form>` : ''}
        </section>

        <section class="sec notes c4">
          <h2>Notes</h2>
          <p class="${noteOf.note ? '' : 'empty-note'}" id="note-text">${noteOf.note ? esc(noteOf.note) : item ? 'No notes yet. Jot down an experiment to try.' : 'No notes yet. Only you can see notes on community pins.'}</p>
          ${noteOf.noteEdited ? `<div class="meta">Edited ${isToday(noteOf.noteEdited) ? 'today' : fmtDay(noteOf.noteEdited)} at ${fmtTime(noteOf.noteEdited)}</div>` : ''}
          <button class="sbtn" data-act="edit-note">${noteOf.note ? 'Edit note +' : 'Add a note +'}</button>
          <form class="inline-form" id="note-form">
            <textarea name="n" rows="4" placeholder="What would you try with this?">${esc(noteOf.note || '')}</textarea>
            <div class="acts"><button class="sbtn" type="submit">Save note</button><button class="sbtn ghost" type="button" data-act="cancel-form">Cancel</button></div>
          </form>
        </section>

        ${near.length ? `
        <section class="sec dark c4">
          <h2>Found nearby</h2>
          <div class="near">
            ${near.map((n, i) => { const ns = sp(n.o.species); return `
              <button data-act="${n.kind === 'f' ? 'open-find' : 'open-pin'}" data-${n.kind === 'f' ? 'id' : 'cid'}="${n.o.id}" style="background:${['#B4F8B4', '#F2F074'][i]};color:var(--night)">
                ${photoHTML(n.o)}<b>${esc(ns.name)}</b><small>${dist(n.km)}</small>
              </button>`; }).join('')}
          </div>
        </section>` : ''}

        <div class="d-actions c4">
          ${item ? `
            <button class="pill mint" data-act="share-community" data-id="${item.id}"><span class="ic">${item.shared === 'shared' ? I.check : I.upRight}</span>${item.shared === 'shared' ? 'Shared to community' : 'Share to community'}</button>
            <p class="fine">Shared finds are anonymous. If the same species is already in the community, yours stays private.</p>
            <button class="pill pink" data-act="see-globe" data-id="${item.id}"><span class="ic">${I.globe}</span>See on globe</button>
            ${item.shared === 'shared' ? `<button class="pill night" data-act="unpin" data-id="${item.id}"><span class="ic">${I.close}</span>Remove my pin from the community</button>` : ''}
            <button class="pill night" data-act="delete-find" data-id="${item.id}"><span class="ic">${I.trash}</span>Delete this find</button>`
          : `
            <button class="pill pink" data-act="see-pin" data-cid="${pin.id}"><span class="ic">${I.globe}</span>See on globe</button>
            ${pin.mine ? `<button class="pill mint" data-act="open-find" data-id="${pin.fromId}"><span class="ic">${I.upRight}</span>Open your find</button>
            <button class="pill night" data-act="unpin" data-id="${pin.fromId}"><span class="ic">${I.close}</span>Remove my pin from the community</button>
            <p class="fine">This is your pin. It shows on the community globe with no name attached.</p>`
            : `<button class="pill mint" data-act="scan"><span class="ic">${I.camera}</span>Scan one yourself</button>
            <p class="fine">Community pins are anonymous. Only the first find of each species is pinned.</p>`}`}
        </div>
      </div>`;

    scr.scrollTop = isBack && params._y != null ? params._y : 0;
    scr.classList.add('scroll');
    scr.classList.toggle('enter', !isBack);

    // where it was found or pinned, next to from / to
    if (detailMap) detailMap.destroy();
    const theme = item ? 'mine' : 'community';
    detailMap = makeMap($('#detail-map'), { interactive: false, center: [src.lon, src.lat], zoom: 30000, maxZoom: 6000, fit: 1, pinScale: 0.8, theme });
    detailMap.setPins([{ id: src.id, lat: src.lat, lon: src.lon, color: pinOn(f.color, theme), r: 9 }]);

    const ideaForm = $('#idea-form');
    if (ideaForm) ideaForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const t = ideaForm.t.value.trim();
      if (!t) return;
      item.ideas = item.ideas || [];
      item.ideas.push({ t, d: ideaForm.d.value.trim() });
      save();
      const y = scr.scrollTop;
      renderDetail(params, true);
      scr.scrollTop = y;
      toast('Idea added');
    });
    const noteForm = $('#note-form');
    if (noteForm) noteForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const note = noteForm.n.value.trim(), when = new Date().toISOString();
      if (item) { item.note = note; item.noteEdited = when; }
      else if (note) state.pinNotes[pin.id] = { note, noteEdited: when };
      else delete state.pinNotes[pin.id];
      save();
      const y = scr.scrollTop;
      renderDetail(params, true);
      scr.scrollTop = y;
      toast('Note saved');
    });
  }

  /* ================= Kept ================= */
  // straight after a scan: check the find, then keep it or delete it
  let keptMap = null;
  function renderKept(params) {
    const scr = $('#s-kept');
    const it = findItem(params.id);
    if (!it) { go('library', {}, { reset: true }); return; }
    const s = sp(it.species);
    scr.innerHTML = `
      ${topBar(it, 'kept-close')}
      ${titleBlock(it)}
      <div class="g4 body">
        ${photoHTML(it, 'k-photo c2')}
        ${fromTo(s)}
        <div class="k-map c4 map-mine"><div id="kept-map"></div></div>
        <p class="k-desc c4">${esc(s.short)}</p>
        <div class="g4 k-acts c4" style="padding:0">
          <button class="c2 del" data-act="kept-delete" data-id="${it.id}">Delete</button>
          <button class="c2 keep" data-act="open-find" data-id="${it.id}" data-replace="1">Keep</button>
        </div>
      </div>`;
    scr.classList.add('scroll');
    scr.scrollTop = 0;
    if (keptMap) keptMap.destroy();
    keptMap = makeMap($('#kept-map'), { interactive: false, center: [it.lon, it.lat], zoom: 30000, maxZoom: 6000, fit: 1, pinScale: 0.8, theme: 'mine' });
    keptMap.setPins([{ id: it.id, lat: it.lat, lon: it.lon, color: pinOn(FN[s.fn].color, 'mine'), r: 9, ring: true }]);
  }

  /* ================= Camera ================= */
  const SCANNABLE = Object.keys(SP).filter((k) => SP[k].mechanismMore);
  const Cam = {
    stream: null, facing: 'environment', timer: null, result: null, torch: false, zoom: 1.3, busy: false,
    el: () => $('#s-camera'),
    video: () => $('#cam-video'),

    async start() {
      const scr = this.el();
      this.resetUI();
      getLocation();
      this.scan();
      await this.open();
    },
    async open() {
      this.close();
      const note = $('#cam-note');
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        note.textContent = 'The camera needs https or localhost, so this is a demo viewfinder.';
        this.el().classList.add('nocam');
        return;
      }
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: this.facing, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
        if (!current || current.name !== 'camera') { this.close(); return; }
        const v = this.video();
        v.srcObject = this.stream;
        v.style.transform = `scale(${this.zoom})${this.facing === 'user' ? ' scaleX(-1)' : ''}`;
        const pr = v.play();
        if (pr && pr.catch) pr.catch(() => {});
        note.textContent = '';
        this.el().classList.remove('nocam');
      } catch (e) {
        this.stream = null;
        note.textContent = 'Camera unavailable, so this is a demo viewfinder.';
        this.el().classList.add('nocam');
      }
    },
    close() {
      if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
      const v = this.video();
      if (v) v.srcObject = null;
    },
    stop() { clearTimeout(this.timer); this.close(); this.busy = false; },
    resetUI() {
      clearTimeout(this.timer);
      const scr = this.el();
      scr.classList.remove('locked');
      this.result = null; this.shot = null; this.busy = false;
      this.unfreeze();
      $('#cam-hint').textContent = 'Point At Something From Nature';
    },
    freeze() {
      const v = this.video();
      if (this.stream && v && !v.paused) v.pause();
    },
    unfreeze() {
      const v = this.video();
      if (this.stream && v && v.paused) { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); }
    },
    scan(ms) {
      clearTimeout(this.timer);
      this.shot = null;
      this.unfreeze();
      this.el().classList.remove('locked');
      $('#cam-hint').textContent = 'Point At Something From Nature';
      this.timer = setTimeout(() => this.lock(), ms || 2600 + Math.random() * 1400);
    },
    pick(exclude) {
      const have = new Set(state.library.map((x) => x.species));
      let pool = SCANNABLE.filter((k) => !have.has(k) && k !== exclude);
      if (!pool.length) pool = SCANNABLE.filter((k) => k !== exclude);
      return pool[Math.floor(Math.random() * pool.length)];
    },
    lock(speciesId) {
      if (!current || current.name !== 'camera') return;
      const id = speciesId || this.pick();
      const s = sp(id);
      this.result = { species: id };
      // the frame we "recognised" is the photo you keep
      if (!this.shot) this.shot = this.capture();
      this.freeze();
      const card = $('#cam-result');
      card.innerHTML = `
        <h2>${esc(s.name)}</h2>
        <p class="sci">${esc(s.sci)}</p>
        <div class="row2">
          <p class="desc">${esc(s.short)}</p>
          <button class="go" data-act="cam-add" aria-label="Add to library">${I.chevronR}</button>
        </div>`;
      $('#cam-hint').textContent = 'Locked on';
      this.el().classList.add('locked');
      if (navigator.vibrate) navigator.vibrate(25);
    },
    // not it? the shutter scans again for something else
    rescan() {
      const ex = this.result && this.result.species;
      this.el().classList.remove('locked');
      this.result = null;
      $('#cam-hint').textContent = 'Rescanning…';
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.lock(this.pick(ex)), 900);
    },
    capture() {
      const src = this.video();
      const w = src.videoWidth, h = src.videoHeight;
      if (!w || !h) return null;
      const side = Math.min(w, h) / this.zoom;
      const c = document.createElement('canvas');
      c.width = c.height = 480;
      const ctx = c.getContext('2d');
      if (this.facing === 'user') { ctx.translate(480, 0); ctx.scale(-1, 1); }
      ctx.drawImage(src, (w - side) / 2, (h - side) / 2, side, side, 0, 0, 480, 480);
      try { return c.toDataURL('image/jpeg', 0.72); } catch (e) { return null; }
    },
    async keep() {
      if (!this.result || this.busy) return;
      this.busy = true;
      const fl = $('#cam-flash');
      fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
      const photo = this.shot || this.capture();
      const loc = await getLocation(1200);
      const now = new Date();
      const iso = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
      const item = {
        id: 'f' + String(state.seq++).padStart(2, '0'), species: this.result.species,
        place: placeName(loc.lat, loc.lon), lat: loc.lat, lon: loc.lon, date: iso,
        photo, ideas: [], shared: null, bookmarked: false, note: '', noteEdited: null,
      };
      state.library.push(item);
      save();
      ui.selMine = item.id;
      go('kept', { id: item.id }, { replace: true });
    },
    shutter() {
      if (this.el().classList.contains('locked')) { this.rescan(); return; }
      $('#cam-hint').textContent = 'Analysing…'; this.scan(650);
    },
    async flip() {
      this.facing = this.facing === 'user' ? 'environment' : 'user';
      await this.open();
    },
    async torchToggle() {
      this.torch = !this.torch;
      $('#cam-torch').classList.toggle('on', this.torch);
      const track = this.stream && this.stream.getVideoTracks()[0];
      const caps = track && track.getCapabilities ? track.getCapabilities() : {};
      if (caps.torch) { try { await track.applyConstraints({ advanced: [{ torch: this.torch }] }); } catch (e) { /* ignore */ } }
      else if (this.torch) toast('Flash not supported here');
    },
  };

  /* ================= Sheets ================= */
  function openSheet(html, opts) {
    opts = opts || {};
    const sh = $('#sheet'), sc = $('#scrim');
    sh.innerHTML = `<div class="grab"></div><div class="sheet-body">${html}</div>`;
    sh.dataset.ctx = opts.ctx || '';
    sh.classList.toggle('tall', !!opts.tall);
    void sh.offsetWidth; // commit the closed position so the slide-up transition runs
    sh.classList.add('show');
    sc.classList.add('show');
  }
  function closeSheet() {
    $('#sheet').classList.remove('show');
    $('#scrim').classList.remove('show');
  }
  const sheetHead = (label) => `<div class="sheet-head"><h3>${label}</h3><button class="cbtn coral" data-act="sheet-close" aria-label="Close">${I.close}</button></div>`;

  function shareFlow(item) {
    const s = sp(item.species), f = FN[s.fn];
    const mine = state.community.find((p) => p.fromId === item.id);
    const existing = mine || allCommunity().find((p) => p.species === item.species);
    if (existing && existing !== mine) {
      if (item.shared !== 'duplicate') { item.shared = 'duplicate'; save(); }
      openSheet(`
        ${sheetHead('Share to community')}
        <div class="share-art">
          <figure>${photoHTML(item)}<figcaption>Your find</figcaption></figure>
          <div class="eq">=</div>
          <figure>${photoHTML(existing)}<figcaption>Already shared</figcaption></figure>
        </div>
        <h2>Already in the community</h2>
        <p class="lead">Someone has already shared a ${esc(s.name)}, so this one wasn’t added. Yours stays in your library.</p>
        <div class="kv">
          <div class="r"><span>Why</span><span>Same species and mechanism</span></div>
          <div class="r"><span>Existing pin</span><span>${esc(existing.place)}</span></div>
          <div class="r"><span>Your find</span><span>Private, in your library</span></div>
        </div>
        <div class="sheet-acts">
          <button class="pill mint" data-act="see-pin" data-cid="${existing.id}"><span class="ic">${I.globe}</span>See the existing pin</button>
          <button class="pill night plain" data-act="sheet-close">Done</button>
        </div>`, { tall: true });
    } else {
      let pin = mine;
      const first = !pin;
      if (!pin) {
        pin = { id: 'u-' + item.id, species: item.species, place: item.place, lat: item.lat, lon: item.lon, date: item.date, mine: true, fromId: item.id };
        state.community.push(pin);
      }
      item.shared = 'shared';
      save();
      openSheet(`
        ${sheetHead('Share to community')}
        <div class="share-art"><figure>${photoHTML(item)}<figcaption>Your find</figcaption></figure></div>
        <h2>${first ? 'Shared anonymously' : 'Already shared'}</h2>
        <p class="lead">${first ? `You’re the first to share a ${esc(s.name)}. It’s now pinned on the community globe with no name attached.` : `Your ${esc(s.name)} is pinned on the community globe with no name attached.`}</p>
        <div class="kv">
          <div class="r"><span>Pinned at</span><span>${esc(pin.place)}</span></div>
          <div class="r"><span>Visible as</span><span>Anonymous</span></div>
          <div class="r"><span>Function</span><span>${f.label}</span></div>
        </div>
        <div class="sheet-acts">
          <button class="pill mint" data-act="see-pin" data-cid="${pin.id}"><span class="ic">${I.globe}</span>See it on the globe</button>
          <button class="pill night plain" data-act="sheet-close">Done</button>
        </div>`, { tall: true });
    }
    if (current && current.name === 'detail') {
      const y = $('#s-detail').scrollTop;
      renderDetail(current.params, true);
      $('#s-detail').scrollTop = y;
    }
  }

  /* ================= Filters (shared by globe and library) ================= */
  const LIFE = window.LIFE_FORMS, USES = window.USES;
  const SORTS = { new: 'Newest first', old: 'Oldest first', az: 'A – Z', fn: 'By function' };
  const DAY = 864e5;
  const fnStyle = (k) => `--c:${FN[k].color};--cf:${k === 'thermal' ? '#F2D9FB' : '#3E211E'}`;
  const badge = (n) => (n ? `<span class="badge">${n}</span>` : '');
  const hereNow = () => lastLoc || window.HOME;

  /* Each filter is a "dimension". Multi ones match any picked value; single ones have a default meaning "no filter". */
  const DIMS = {
    fn: { label: 'What it does', multi: true, opts: () => Object.keys(FN).map((k) => [k, FN[k].label]), of: (s) => [s.fn] },
    life: { label: 'What it is', multi: true, opts: () => Object.entries(LIFE), of: (s) => [s.life] },
    use: { label: 'Design for', multi: true, opts: () => Object.entries(USES), of: (s) => s.uses },
    near: {
      label: 'Where', single: 'any',
      opts: () => [['any', 'Anywhere'], ['100', 'Within 100 km'], ['1000', 'Within 1,000 km']],
      test: (x, v) => v === 'any' || km(hereNow(), x) <= +v,
    },
    show: {
      label: 'Show', single: 'all',
      opts: () => [['all', 'All finds'], ['bookmarked', 'Bookmarked'], ['notes', 'With notes'], ['ideas', 'With my ideas'], ['shared', 'Shared'], ['private', 'Private']],
      test: (x, v) => (isPin(x)
        ? { all: true, bookmarked: saved(x.id), notes: false, ideas: false, shared: true, private: false }[v]
        : { all: true, bookmarked: !!x.bookmarked, notes: !!x.note, ideas: !!(x.ideas && x.ideas.length), shared: x.shared === 'shared', private: x.shared !== 'shared' }[v]),
    },
    when: {
      label: 'Kept', single: 'any',
      opts: () => [['any', 'Any time'], ['week', 'This week'], ['month', 'This month']],
      test: (x, v) => v === 'any' || !x.date || Date.now() - d(x.date).getTime() <= (v === 'week' ? 7 : 31) * DAY,
    },
  };
  const CTX_DIMS = { globe: ['fn', 'life', 'use', 'near'], library: ['fn', 'life', 'use', 'show', 'when'] };
  const freshFilters = (ctx) => Object.fromEntries(CTX_DIMS[ctx].map((k) => [k, DIMS[k].multi ? new Set() : DIMS[k].single]));
  const F = { globe: freshFilters('globe'), library: freshFilters('library') };

  // does item x pass every filter in ctx? skip ignores one dimension; over replaces one single value (for counting)
  function passes(ctx, x, skip, over) {
    const st = F[ctx], s = sp(x.species);
    return CTX_DIMS[ctx].every((k) => {
      if (k === skip) return true;
      const D = DIMS[k];
      if (D.multi) return !st[k].size || D.of(s).some((v) => st[k].has(v));
      return D.test(x, over && over.k === k ? over.v : st[k]);
    });
  }
  // items a context filters (each with weight 1)
  function ctxItems(ctx) {
    if (ctx === 'library') return libSource().filter(matchesSearch).map((x) => ({ x, w: 1 }));
    const mine = ui.mode === 'mine';
    return (mine ? state.library : allCommunity()).map((x) => ({ x, w: 1 }));
  }
  const total = (list) => list.reduce((t, i) => t + i.w, 0);
  function optCount(ctx, k, v) {
    const D = DIMS[k];
    return total(ctxItems(ctx).filter(({ x }) => (D.multi ? passes(ctx, x, k) && D.of(sp(x.species)).includes(v) : passes(ctx, x, null, { k, v }))));
  }
  const resultCount = (ctx) => total(ctxItems(ctx).filter(({ x }) => passes(ctx, x)));
  const activeCount = (ctx) => CTX_DIMS[ctx].reduce((t, k) => t + (DIMS[k].multi ? F[ctx][k].size : F[ctx][k] !== DIMS[k].single ? 1 : 0), 0);
  function toggleFilter(ctx, k, v) {
    const D = DIMS[k];
    if (D.multi) { const set = F[ctx][k]; set.has(v) ? set.delete(v) : set.add(v); }
    else F[ctx][k] = F[ctx][k] === v ? D.single : v;
  }
  const resetFilters = (ctx) => { F[ctx] = freshFilters(ctx); };

  function filterSheetHTML(ctx) {
    const st = F[ctx];
    const active = activeCount(ctx), n = resultCount(ctx);
    const head = (k) => `<div class="f-label"><b>${DIMS[k].label}</b></div>`;
    const pills = (k) => `${head(k)}<div class="f-opts">${DIMS[k].opts().map(([v, label]) => {
      const on = DIMS[k].multi ? st[k].has(v) : st[k] === v;
      const c = optCount(ctx, k, v);
      const isDefault = !DIMS[k].multi && v === DIMS[k].single;
      return `<button class="${on ? 'on' : ''}" data-act="f-tog" data-ctx="${ctx}" data-k="${k}" data-v="${v}" ${!c && !on && !isDefault ? 'disabled' : ''} aria-pressed="${on}"><span>${esc(label)}</span></button>`;
    }).join('')}</div>`;
    return `
      <div class="sheet-head">
        <h3>Filters</h3>
        ${active ? `<button class="sbtn" data-act="f-reset" data-ctx="${ctx}">Clear ${active}</button>` : ''}
      </div>
      <p class="sub">${n ? `Showing ${countText(n)}` : 'Nothing matches'}</p>
      <div class="f-fns ${st.fn.size ? 'some' : ''}">
        ${Object.keys(FN).map((k) => { const on = st.fn.has(k), c = optCount(ctx, 'fn', k); return `
          <button class="f-fn ${on ? 'on' : ''}" data-act="f-tog" data-ctx="${ctx}" data-k="fn" data-v="${k}" style="${fnStyle(k)}" ${!c && !on ? 'disabled' : ''} aria-pressed="${on}" title="${FN[k].verb}">${FN[k].label}</button>`; }).join('')}
      </div>
      ${CTX_DIMS[ctx].filter((k) => k !== 'fn').map(pills).join('')}`;
  }
  function sortSheetHTML() {
    return `<div class="sheet-head"><h3>Sort</h3></div>
      <div class="f-opts">${Object.keys(SORTS).map((v) => `<button class="${ui.lib.sort === v ? 'on' : ''}" data-act="f-sort" data-v="${v}" aria-pressed="${ui.lib.sort === v}"><span>${SORTS[v]}</span></button>`).join('')}</div>`;
  }
  function openFilters(ctx) {
    if (ctx === 'globe') getLocation(3000).then(() => applyFilters('globe', true)); // refresh "near me" once we know where you are
    openSheet(filterSheetHTML(ctx), { ctx });
  }
  // re-render whatever shows the filters for this context (screen + open sheet)
  function applyFilters(ctx, quiet) {
    if (ctx === 'library') refreshLibrary();
    else { if (!quiet) { ui.selComm = null; ui.selMine = null; } refreshGlobe(); }
    const sh = $('#sheet');
    if (sh.classList.contains('show') && sh.dataset.ctx === ctx) $('#sheet .sheet-body').innerHTML = filterSheetHTML(ctx);
  }
  function refreshGlobeFilters() {
    const btn = $('.tool-filter'), n = activeCount('globe');
    btn.innerHTML = I.filter + badge(n);
    btn.setAttribute('aria-label', n ? `Filters, ${n} on` : 'Filters');
  }

  /* ================= Profile =================
     Switched off for now: nothing links here and the screen is not in index.html.
     To bring it back: add <section class="screen profile" id="s-profile"></section>, a button with
     data-act="profile", the 'profile' action and 'profile: renderProfile' in RENDER. */
  function renderProfile() {
    const scr = $('#s-profile');
    const lib = libSorted();
    const n = lib.length;
    const byFn = {};
    lib.forEach((x) => { const f = sp(x.species).fn; byFn[f] = (byFn[f] || 0) + 1; });
    const fnKeys = Object.keys(FN);
    const got = fnKeys.filter((k) => byFn[k]).length;
    const maxFn = Math.max(1, ...Object.values(byFn));
    const shared = lib.filter((x) => x.shared === 'shared');
    const ideas = lib.reduce((t, x) => t + ((x.ideas && x.ideas.length) || 0), 0);
    const first = lib.length ? lib[lib.length - 1].date : null;

    // finds per week for the last 8 weeks (this week on the right)
    const WEEKS = 8, wk = new Array(WEEKS).fill(0), now = Date.now();
    lib.forEach((x) => { const w = Math.floor((now - d(x.date).getTime()) / (7 * 864e5)); if (w >= 0 && w < WEEKS) wk[WEEKS - 1 - w]++; });
    const wkMax = Math.max(1, ...wk), wkTotal = wk.reduce((t, v) => t + v, 0);
    const ramp = ['#F26245', '#F059A0', '#F2F074', '#B4F8B4'];

    scr.innerHTML = `
      <div class="bar"><button class="cbtn coral" data-act="back" aria-label="Close">${I.close}</button></div>
      <div class="p-head">
        <span class="avatar">${avatarSVG()}</span>
        <div><h1 class="t1">Explorer</h1><p class="since">${first ? `Exploring since ${fmtDate(first)}` : 'Just getting started'}</p></div>
      </div>
      <p class="p-note">Your finds are private unless you share them. Shared finds are always anonymous.</p>

      <div class="g4 body">
        <div class="stat mint c1"><b class="t1">${n}</b><span>${n === 1 ? 'Find' : 'Finds'}</span></div>
        <div class="stat yellow c1"><b class="t1">${got}/${fnKeys.length}</b><span>Functions</span></div>
        <div class="stat cyan c1" style="color:var(--night)"><b class="t1">${shared.length}</b><span>Shared</span></div>
        <div class="stat lav c1" style="color:var(--night)"><b class="t1">${ideas}</b><span>${ideas === 1 ? 'Idea' : 'Ideas'}</span></div>

        <section class="sec record c4">
          <h2>${got} of ${fnKeys.length} functions</h2>
          <div class="fn-rows">
            ${fnKeys.map((k) => { const c = byFn[k] || 0; return `
              <div class="fn-row ${c ? '' : 'none'}">
                <span class="lab">${FN[k].label}</span>
                <span class="track">${c ? `<span style="width:${Math.max(8, (c / maxFn) * 100)}%;background:${accent(k)}"></span>` : ''}</span>
                <span class="n">${c || 'Not yet'}</span>
              </div>`; }).join('')}
          </div>
        </section>

        <section class="sec prin c4">
          <h2>${countText(wkTotal)} in ${WEEKS} weeks</h2>
          <div class="wk">${wk.map((v, i) => `<i style="height:${v ? Math.max(18, (v / wkMax) * 100) : 12}%;${v ? `background:${ramp[Math.min(3, Math.floor((i / WEEKS) * 4))]}` : ''}"><b>${v || ''}</b></i>`).join('')}</div>
          <div class="wk-l"><span>${WEEKS} weeks ago</span><span>This week</span></div>
        </section>

        <div class="c4">
          <div class="sec-head"><h2>Recent finds</h2><button class="sbtn" data-act="lib-open">See all</button></div>
          ${lib.length ? `<div class="row p-row">${lib.slice(0, 8).map(cardHTML).join('')}</div>` : '<p class="empty" style="padding:0">No finds yet.</p>'}
        </div>

        <section class="sec ideas c4">
          <h2>Shared with the community</h2>
          ${shared.length ? `<div class="list">${shared.map((x) => { const xs = sp(x.species); return `
            <button data-act="open-find" data-id="${x.id}">${photoHTML(x)}
              <span><b>${esc(xs.name)}</b><small>${esc(x.place)}</small></span>
              <span class="n">Anonymous</span>
            </button>`; }).join('')}</div>`
          : '<p>Nothing shared yet. Open a find and tap Share to community to pin it on the community globe.</p>'}
        </section>

        <section class="sec mech c4">
          <h2>About ADAPTED</h2>
          <p>ADAPTED is a field guide to biomimicry: point your camera at something from nature, find the mechanism behind it, and keep ideas for how to design with it. In this prototype, mechanism recognition is simulated.</p>
        </section>

        <section class="sec notes c4">
          <h2>Credits</h2>
          <p>Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors. Map tiles by <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a>, drawn with MapLibre.</p>
          <p>Demo and community photos from Wikimedia Commons.</p>
          <div class="more credits">
            ${Object.keys(window.PHOTOS || {}).map((k) => { const c = window.PHOTOS[k]; return `${esc(sp(k).name)}: <a href="${esc(c.page)}" target="_blank" rel="noopener">${esc(c.artist || 'Unknown')}</a> (${esc(c.license)})`; }).join('<br>')}
          </div>
          <button class="sbtn" data-act="toggle-more">Read more +</button>
        </section>

        <div class="d-actions c4">
          <button class="pill night" data-act="reset-data" id="reset-btn"><span class="ic">${I.flip}</span>Reset demo data</button>
        </div>
      </div>`;
    scr.classList.add('scroll');
    scr.scrollTop = 0;
  }

  /* ================= Actions ================= */
  function rerenderDetail() {
    if (!current || current.name !== 'detail') return;
    const y = $('#s-detail').scrollTop;
    renderDetail(current.params, true);
    $('#s-detail').scrollTop = y;
  }
  const ACT = {
    back: () => back('library'),
    'lib-open': () => go('library', {}, { reset: true }),
    'globe-filter': () => openFilters('globe'),
    filters: (el) => openFilters(el.dataset.ctx),
    sort: () => openSheet(sortSheetHTML(), { ctx: 'sort' }),
    'f-tog': (el) => { toggleFilter(el.dataset.ctx, el.dataset.k, el.dataset.v); applyFilters(el.dataset.ctx); },
    'f-sort': (el) => { ui.lib.sort = el.dataset.v; refreshLibrary(); closeSheet(); },
    'f-reset': (el) => { resetFilters(el.dataset.ctx); applyFilters(el.dataset.ctx); },
    locate: async () => {
      toast('Finding you…');
      const loc = await getLocation();
      if (!loc.real) toast('Location unavailable, showing Brooklyn');
      else $('#toast').classList.remove('show');
      gmap.flyTo([loc.lon, loc.lat], 3000, 1600);
    },
    'open-pin': (el) => go('detail', { cid: el.dataset.cid }),
    'open-find': (el) => go('detail', { id: el.dataset.id }, { replace: !!el.dataset.replace }),
    scan: (el) => go('camera', {}, { replace: !!(el && el.dataset && el.dataset.replace) }),
    'cam-close': () => back('globe'),
    'cam-add': () => Cam.keep(),
    'cam-torch': () => Cam.torchToggle(),
    'cam-flip': () => Cam.flip(),
    'kept-close': () => back('globe'),
    'kept-delete': (el) => {
      deleteFind(el.dataset.id);
      toast('Deleted');
      go('camera', {}, { replace: true });
    },
    'delete-find': (el) => {
      if (!armed(el, 'Tap again to delete this find')) return;
      const id = el.dataset.id;
      deleteFind(id);
      // drop any screens in the history that show this find or its pin
      for (let i = stack.length - 1; i >= 0; i--) { const q = stack[i].params || {}; if (q.id === id || q.cid === 'u-' + id) stack.splice(i, 1); }
      toast('Find deleted');
      back('library');
    },
    // the bin at the top of your find: ask in a sheet, then delete
    'ask-delete': (el) => {
      const it = findItem(el.dataset.id);
      if (!it) return;
      const shared = it.shared === 'shared';
      openSheet(`
        ${sheetHead('Delete this find')}
        <div class="share-art"><figure>${photoHTML(it)}<figcaption>${esc(sp(it.species).name)}</figcaption></figure></div>
        <p class="lead">This removes it from your library and your globe${shared ? ', and takes its pin off the community globe' : ''}. You can’t undo this.</p>
        <div class="sheet-acts">
          <button class="pill coral" data-act="delete-find" data-id="${it.id}" data-armed="1"><span class="ic">${I.trash}</span>Delete this find</button>
          <button class="pill night plain" data-act="sheet-close">Cancel</button>
        </div>`, { tall: true });
    },
    unpin: (el) => {
      if (!armed(el, 'Tap again to remove your pin')) return;
      const it = findItem(el.dataset.id);
      unpin(el.dataset.id);
      if (it) it.shared = null;
      save();
      for (let i = stack.length - 1; i >= 0; i--) { const q = stack[i].params || {}; if (q.cid === 'u-' + el.dataset.id) stack.splice(i, 1); }
      toast('Removed from the community');
      if (current && current.params && current.params.cid) go('detail', { id: el.dataset.id }, { replace: true });
      else rerenderDetail();
    },
    'share-native': (el) => { const s = sp(el.dataset.sp); nativeShare(`${s.name}: ${s.title}`, `${s.short} Found with ADAPTED.`); },
    // works for your finds (data-id) and community pins (data-cid), on cards and on the find page
    bookmark: (el) => {
      let on;
      if (el.dataset.cid) {
        const cid = el.dataset.cid;
        on = !saved(cid);
        state.saved = on ? state.saved.concat(cid) : state.saved.filter((c) => c !== cid);
      } else {
        const it = findItem(el.dataset.id);
        if (!it) return;
        on = it.bookmarked = !it.bookmarked;
      }
      save();
      const key = el.dataset.cid ? `[data-cid="${el.dataset.cid}"]` : `[data-id="${el.dataset.id}"]`;
      $$(`[data-act="bookmark"]${key}`).forEach((b) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      replay(el);
      buzz();
    },
    'toggle-more': (el) => {
      const sec = el.closest('.sec');
      sec.classList.toggle('open');
      el.textContent = sec.classList.contains('open') ? 'Read less −' : 'Read more +';
    },
    'add-idea': (el) => { el.style.display = 'none'; const f = $('#idea-form'); f.classList.add('show'); f.t.focus(); },
    'edit-note': (el) => { el.style.display = 'none'; const f = $('#note-form'); f.classList.add('show'); $('#note-text').style.display = 'none'; f.n.focus(); },
    'cancel-form': rerenderDetail,
    'share-community': (el) => shareFlow(findItem(el.dataset.id)),
    'see-globe': (el) => go('globe', { mode: 'mine', focus: el.dataset.id }, { reset: true }),
    'see-pin': (el) => go('globe', { mode: 'community', focusPin: el.dataset.cid }, { reset: true }),
    'sheet-close': closeSheet,
    'reset-data': (el) => {
      if (!armed(el, 'Tap again to erase your finds')) return;
      localStorage.removeItem(KEY);
      state = freshState();
      ui.selMine = null; ui.selComm = null;
      closeSheet();
      go('globe', { mode: 'community' }, { reset: true });
      toast('Demo data restored');
    },
  };

  APP.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (el && ACT[el.dataset.act]) {
      e.preventDefault();
      const wait = iconFx(el);
      if (!wait) { ACT[el.dataset.act](el, e); return; }
      // buttons that leave the page wait for their icon animation to show
      if (!el._fx) el._fx = setTimeout(() => { el._fx = 0; ACT[el.dataset.act](el, e); }, wait);
      return;
    }
    const tab = e.target.closest('[data-tab]');
    if (tab) {
      const t = tab.dataset.tab;
      if (t === 'globe') spinGlobe(tab); else replay(tab, 'spin');
      // the plus tilts and comes back (0.5s), a short pause, then the camera opens
      if (t === 'camera') { if (calm()) go('camera'); else if (!tab._wait) tab._wait = setTimeout(() => { tab._wait = 0; go('camera'); }, 760); }
      else if (!current || current.name !== t) go(t, {}, { reset: true });
      return;
    }
    const mode = e.target.closest('[data-mode]');
    if (mode && mode.dataset.mode !== ui.mode) {
      buzz();
      ui.mode = mode.dataset.mode;
      ui.selComm = null;
      ui.selMine = null;
      if (current && current.name === 'library') renderLibrary();
      else renderGlobe({ mode: ui.mode });
    }
  });
  // cards are not <button>s (they hold a bookmark button), so give them the keyboard too
  APP.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role="button"][data-act]')) { e.preventDefault(); e.target.click(); }
  });
  $('#scrim').addEventListener('click', closeSheet);
  $('#shutter').addEventListener('click', () => { buzz(12); Cam.shutter(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if ($('#sheet').classList.contains('show')) closeSheet();
      else if (current && ['detail', 'camera', 'kept'].includes(current.name)) back('globe');
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && current && current.name === 'camera') Cam.close();
    else if (!document.hidden && current && current.name === 'camera') Cam.open();
  });

  /* ================= Boot ================= */
  const RENDER = {
    splash: () => {},
    globe: renderGlobe,
    library: renderLibrary,
    detail: renderDetail,
    kept: renderKept,
    camera: () => Cam.start(),
  };

  function paintIcons() {
    $('#s-globe .avatar').innerHTML = avatarSVG();
    $('.tool-filter').innerHTML = I.filter;
    $('[data-act="locate"]').innerHTML = I.pin;
    $('[data-act="cam-close"]').innerHTML = I.close;
    $('#cam-torch').innerHTML = I.zap;
    $('[data-act="cam-flip"]').innerHTML = I.flip;
    // nav icons: the app's globe icon, a thin round-capped plus, four rings
    $('#tabbar [data-tab="globe"]').innerHTML = I.globe;
    $('#tabbar [data-tab="camera"]').innerHTML = SV('<path d="M12 2.5v19M2.5 12h19"/>', 2.6);
    $('#tabbar [data-tab="library"]').innerHTML = SV('<circle cx="7" cy="7" r="3.4"/><circle cx="17" cy="7" r="3.4"/><circle cx="7" cy="17" r="3.4"/><circle cx="17" cy="17" r="3.4"/>', 1.6);
  }

  paintIcons();
  const params = new URLSearchParams(location.search);
  const start = params.get('screen');
  if (start && RENDER[start] && start !== 'splash') {
    // deep links for review: ?screen=library | globe&mode=mine | detail&id=f11 | kept&id=f11 | camera
    const p = {};
    params.forEach((v, k) => { if (k !== 'screen') p[k] = v; });
    go(start, p, { reset: true });
  } else {
    show('splash', {});
    let left = false;
    const leave = () => { if (left) return; left = true; go('globe', { mode: 'community' }, { reset: true }); };
    $('#s-splash').addEventListener('click', leave);
    setTimeout(leave, 3400);
  }
})();
