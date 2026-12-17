/* 大阪・京都 9日遊 手冊 — Vue 3 (global build, no build step). */
(() => {
const { createApp, nextTick } = Vue;
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const SVG = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON = {
  train: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="3" width="16" height="14" rx="3"/><path d="M4 11h16M8 21l2-4M16 21l-2-4"/></svg>',
  bed: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/></svg>',
  pinS: '<svg style="width:15px;height:15px;vertical-align:-2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>'
};
const NAV = [
  { v: 'plan', t: '行程', icon: SVG('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>') },
  { v: 'tix', t: '我的票券', icon: SVG('<path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4z"/><path d="M13 5v2M13 17v2M13 11v2"/>') },
  { v: 'pass', t: '交通', icon: SVG('<rect x="4" y="3" width="16" height="14" rx="3"/><path d="M4 11h16M8 21l2-4M16 21l-2-4"/><circle cx="8.5" cy="14" r=".6"/><circle cx="15.5" cy="14" r=".6"/>') },
  { v: 'map', t: '地圖', icon: SVG('<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>') },
  { v: 'info', t: '資訊', icon: SVG('<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>') }
];
const store = {
  get: k => { try { return localStorage.getItem(k) } catch (e) { return null } },
  set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} },
  del: k => { try { localStorage.removeItem(k) } catch (e) {} }
};

async function decrypt(person, pw) {
  const r = await fetch('data/' + person + '.json', { cache: 'no-store' });
  if (!r.ok) throw new Error('load');
  const e = await r.json();
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(e.s), iterations: e.it, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(e.i) }, key, b64(e.c));
  return JSON.parse(new TextDecoder().decode(pt));
}

/* Japan time, independent of the phone's timezone (JST has no DST). ?now=2026-12-20T08:15 overrides for testing. */
const OVERRIDE = (() => { const m = location.search.match(/[?&]now=(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/); return m ? m.slice(1).map(Number) : null })();
const T0 = Date.now();
function jpNow() {
  if (OVERRIDE) { const [y, mo, d, h, mi] = OVERRIDE; const base = Date.UTC(y, mo - 1, d, h, mi) + (Date.now() - T0); const j = new Date(base); return { y: j.getUTCFullYear(), m: j.getUTCMonth() + 1, d: j.getUTCDate(), h: j.getUTCHours(), mi: j.getUTCMinutes() } }
  const j = new Date(Date.now() + 9 * 3600e3);
  return { y: j.getUTCFullYear(), m: j.getUTCMonth() + 1, d: j.getUTCDate(), h: j.getUTCHours(), mi: j.getUTCMinutes() };
}
const dayKey = n => n.m + '/' + String(n.d).padStart(2, '0');
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m };
const pad = n => String(n).padStart(2, '0');

/* ---------- map: keyless Google embeds; routes are computed live by Google when opened ---------- */
const ll = p => p.lat + ',' + p.lng;
const distM = (a, b) => { const R = 6371e3, r = x => x * Math.PI / 180, dLa = r(b.lat - a.lat), dLo = r(b.lng - a.lng); const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)) };
const GM = 'https://www.google.com/maps';
const embedDir = (pts, flg) => GM + '?saddr=' + ll(pts[0]) + '&daddr=' + pts.slice(1).map(ll).join('+to:') + (flg ? '&dirflg=' + flg : '') + '&hl=zh-TW&output=embed';
const gq = p => encodeURIComponent(p.q || p.name);
/* With a Google place_id the link opens the real Google Maps place page; without one (e.g. the Airbnb) it falls back to coordinates. */
const appDir = (a, b, mode) => GM + '/dir/?api=1'
  + (a ? '&origin=' + (a.pid ? gq(a) + '&origin_place_id=' + a.pid : a.q ? gq(a) : ll(a)) : '')
  + '&destination=' + (b.pid ? gq(b) + '&destination_place_id=' + b.pid : b.q ? gq(b) : ll(b)) + '&travelmode=' + mode;
/* ---------- map ----------
   Overview: OpenStreetMap (MapLibre + OpenFreeMap, no key).
   Walk / drive lines + times: OSRM on routing.openstreetmap.de (FOSSGIS), cached per phone.
   Transit: Google's own live plan via the keyless embed (Google's APIs have no Japan transit). */
const ML = 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/';
let mlP = null;
const loadML = () => mlP || (mlP = new Promise((res, rej) => {
  const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = ML + 'maplibre-gl.css'; document.head.append(c);
  const s = document.createElement('script'); s.src = ML + 'maplibre-gl.js'; s.onload = () => res(window.maplibregl); s.onerror = () => { mlP = null; rej(new Error('ml')) }; document.head.append(s);
}));
const isDark = () => matchMedia('(prefers-color-scheme: dark)').matches;
const WALK = 1300;
const MODES = [{ v: 'walk', t: '步行' }, { v: 'transit', t: '大眾運輸' }, { v: 'drive', t: '開車' }];
const OSRM = { walk: 'routed-foot/route/v1/foot', drive: 'routed-car/route/v1/driving' };
const inflight = {};
function osrm(mode, a, b) {
  const k = 'r2:' + mode + ':' + ll(a) + ';' + ll(b);
  const c = store.get(k); if (c) { try { return Promise.resolve(JSON.parse(c)) } catch (e) {} }
  if (inflight[k]) return inflight[k];
  return inflight[k] = fetch(`https://routing.openstreetmap.de/${OSRM[mode]}/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`)
    .then(r => r.json()).then(j => {
      const r = j.routes && j.routes[0]; if (!r) throw new Error('route');
      const out = { c: r.geometry.coordinates.map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]), s: Math.round(r.duration), m: Math.round(r.distance) };
      store.set(k, JSON.stringify(out)); return out;
    }).finally(() => { delete inflight[k] });
}
const fmtMin = s => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + ' 分' : Math.floor(m / 60) + ' 小時 ' + (m % 60) + ' 分' };
const fmtKm = m => m < 1000 ? m + ' m' : (m / 1000).toFixed(1) + ' km';
const FLG = { walk: 'w', transit: 'r', drive: 'd' }, TM = { walk: 'walking', transit: 'transit', drive: 'driving' };
const MapSeg = {
  props: ['g'], emits: ['mode'],
  data() { return { open: false, r: null, err: false, MODES } },
  computed: {
    src() { return embedDir([this.g.a, this.g.b], FLG[this.g.mode]) },
    app() { return appDir(this.g.a, this.g.b, TM[this.g.mode]) },
    here() { return appDir(null, this.g.b, TM[this.g.mode]) },
    info() {
      if (this.g.mode === 'transit') return '直線 ' + fmtKm(Math.round(this.g.d)) + '・班次和時間看 Google 即時路線';
      if (this.r) return (this.g.mode === 'walk' ? '步行約 ' : '開車約 ') + fmtMin(this.r.s) + '・' + fmtKm(this.r.m);
      return this.err ? '路線服務暫時連不上，直接看 Google 路線' : '計算中…';
    }
  },
  watch: { 'g.mode': { immediate: true, handler() { this.load() } } },
  methods: {
    load() { this.r = null; this.err = false; const m = this.g.mode; if (m === 'transit') return; osrm(m, this.g.a, this.g.b).then(r => { if (this.g.mode === m) this.r = r }).catch(() => { this.err = true }) }
  },
  template: `<li class="mseg">
    <div class="mmodes" role="radiogroup" :aria-label="g.a.name+' 到 '+g.b.name+' 的交通方式'"><button v-for="x in MODES" :key="x.v" type="button" role="radio" :aria-checked="g.mode===x.v" @click="$emit('mode',x.v)">{{x.t}}</button></div>
    <div class="mline"><span class="mmode">{{info}}</span><button class="mbtn" type="button" :aria-expanded="open" @click="open=!open">{{open?'收起 Google 路線':'看 Google 即時路線'}}</button></div>
    <div v-if="open" class="mlive"><iframe :key="g.mode" :src="src" loading="lazy" referrerpolicy="no-referrer-when-downgrade" :title="g.a.name+' 到 '+g.b.name+' 的路線'"></iframe>
      <div class="mlinks"><a :href="app" target="_blank" rel="noopener">在 Google 地圖 App 開</a><a :href="here" target="_blank" rel="noopener">從我現在的位置出發</a></div></div></li>`
};
const COLORS = dk => ({ walk: dk ? '#9db8e6' : '#2d5591', drive: dk ? '#7fd1a8' : '#1e7a4f', transit: dk ? '#ff7a62' : '#c63f2b' });
const TripMap = {
  props: ['stops', 'segs'],
  data() { return { state: '地圖載入中…' } },
  template: `<div class="mframe" role="region" aria-label="當天路線地圖"><div ref="el" class="mcanvas"></div><p class="mload" v-if="state">{{state}}</p></div>`,
  watch: { segs: { deep: true, handler() { this.draw() } } },
  async mounted() {
    try {
      const ml = await loadML(); if (this.dead) return;
      const S = this.stops, dk = this.dk = isDark(), bounds = new ml.LngLatBounds();
      S.forEach(p => bounds.extend([p.lng, p.lat]));
      const m = this.m = new ml.Map({
        container: this.$refs.el, style: 'https://tiles.openfreemap.org/styles/' + (dk ? 'dark' : 'liberty'),
        bounds, fitBoundsOptions: { padding: 50, maxZoom: 16 }, attributionControl: { compact: true }, cooperativeGestures: true,
        locale: { 'CooperativeGesturesHandler.MobileHelpText': '用兩指移動地圖', 'CooperativeGesturesHandler.WindowsHelpText': '按住 Ctrl 再滾動來縮放', 'CooperativeGesturesHandler.MacHelpText': '按住 ⌘ 再滾動來縮放' }
      });
      m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
      const groups = [];
      S.forEach((p, i) => { const L = String.fromCharCode(65 + i), t = L + ' ' + p.name + (p.t ? ' ' + p.t : ''), g = groups.find(g => distM(g.p, p) < 60); if (g) { g.L.push(L); g.n.push(t) } else groups.push({ p, L: [L], n: [t] }) });
      for (const g of groups) {
        const e = document.createElement('button'); e.type = 'button'; e.className = 'mpin'; e.textContent = g.L.join('·'); e.setAttribute('aria-label', g.n.join('、'));
        new ml.Marker({ element: e }).setLngLat([g.p.lng, g.p.lat]).setPopup(new ml.Popup({ offset: 18, closeButton: false }).setText(g.n.join('\n'))).addTo(m);
      }
      m.on('load', () => {
        this.state = ''; const C = COLORS(dk);
        m.addSource('segs', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        m.addLayer({ id: 'transit', type: 'line', source: 'segs', filter: ['==', ['get', 'mode'], 'transit'], layout: { 'line-cap': 'round' }, paint: { 'line-color': C.transit, 'line-width': 3, 'line-dasharray': [1.5, 1.5] } });
        m.addLayer({ id: 'road', type: 'line', source: 'segs', filter: ['!=', ['get', 'mode'], 'transit'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['match', ['get', 'mode'], 'drive', C.drive, C.walk], 'line-width': 4.5, 'line-opacity': .9 } });
        this.ready = true; this.draw();
      });
    } catch (e) { this.state = '地圖載入失敗（可能沒有網路）。下面每一段仍可用 Google 看路線。' }
  },
  methods: {
    async draw() {
      if (!this.ready) return;
      const tick = this.tick = (this.tick || 0) + 1;
      const straight = g => [[g.a.lng, g.a.lat], [g.b.lng, g.b.lat]];
      const feats = this.segs.map(g => ({ type: 'Feature', properties: { mode: g.mode }, geometry: { type: 'LineString', coordinates: straight(g) } }));
      const set = () => { const s = this.m && this.m.getSource('segs'); if (s && tick === this.tick) s.setData({ type: 'FeatureCollection', features: feats }) };
      set();
      await Promise.all(this.segs.map((g, i) => g.mode === 'transit' ? null : osrm(g.mode, g.a, g.b).then(r => { feats[i].geometry.coordinates = r.c }).catch(() => {})));
      if (!this.dead) set();
    }
  },
  unmounted() { this.dead = true; if (this.m) this.m.remove() }
};

const SpotHead = {
  props: ['s'],
  template: `<span class="when"><span class="tm" v-if="s.time">{{s.time}}</span><span class="slot" v-else>{{s.slot}}</span></span><span class="what"><h3>{{s.name}}</h3><span class="brief" v-if="s.brief">{{s.brief}}</span></span>`
};
const GuideStep = {
  props: ['k'],
  template: `<div class="step"><img :src="k.img" :alt="k.title" loading="lazy"><div><h3>{{k.title}}</h3><p>{{k.text}}</p></div></div>`
};
const TransitLeg = {
  props: ['l', 'now'],
  computed: {
    isToday() { return this.l.date === dayKey(this.now) },
    planned() { return (this.l.trains || []).find(t => t.dep === this.l.plan) || (this.l.trains || [])[0] || null },
    next() {
      if (!this.isToday) return null;
      const n = this.now.h * 60 + this.now.mi;
      const t = (this.l.trains || []).filter(t => toMin(t.dep) >= n).sort((a, b) => toMin(a.dep) - toMin(b.dep))[0];
      return t ? { ...t, wait: toMin(t.dep) - n } : null;
    },
    fareText() { const t = this.planned; return t && t.fare ? t.fare + '円' : '' },
    ekitan() {
      let dt, tm;
      if (this.isToday) { const n = this.now; dt = '' + n.y + pad(n.m) + pad(n.d); tm = pad(n.h) + pad(n.mi) }
      else { const [m, d] = this.l.date.split('/').map(Number); dt = '2026' + pad(m) + pad(d); tm = (this.l.plan || '08:00').replace(':', '') }
      return `https://ekitan.com/transit/route/sf-${this.l.sf}/st-${this.l.st}?dt=${dt}&tm=${tm}&ep=1`;
    }
  },
  template: `<div class="leg">
    <div class="lh"><b>{{l.from}} → {{l.to}}</b><span class="pay">{{l.pay}}<template v-if="fareText">・{{fareText}}</template></span></div>
    <div class="pl" v-if="planned">預定 {{planned.dep}} → {{planned.arr}}・{{planned.line}}<template v-if="planned.transfers">・轉乘 {{planned.transfers}} 次</template></div>
    <div class="nx" v-if="isToday && next">下一班 <b>{{next.dep}}</b>（還有 {{next.wait}} 分）→ {{next.arr}} 到・{{next.line}}</div>
    <div class="nx" v-else-if="isToday">表上今天的班次都過了，按下面查最新班次。</div>
    <div class="nt" v-if="l.note">{{l.note}}</div>
    <a class="eki" :href="ekitan" target="_blank" rel="noopener">用駅探查</a>
  </div>`
};

createApp({
  components: { SpotHead, GuideStep, TransitLeg, MapSeg, TripMap },
  data() {
    return {
      D: null, who: store.get('h_who') || 'vincent', pw: '', rem: false, busy: false, err: '',
      view: 'plan', cur: 1, md: 1, modes: (() => { try { return JSON.parse(store.get('h_modes') || '{}') } catch (e) { return {} } })(), vi: 0, vt: null, now: jpNow(),
      people: [{ v: 'vincent', n: 'Vincent' }, { v: 'chris', n: 'Chris' }, { v: 'fish', n: 'Fish' }],
      nav: NAV, ICON
    };
  },
  computed: {
    today() { return dayKey(this.now) },
    credits() {
      if (!this.D) return [];
      const out = [], seen = new Set();
      for (const d of this.D.days) {
        const add = (p, name) => { if (p && p.page && !seen.has(p.page)) { seen.add(p.page); out.push({ name, page: p.page, credit: p.credit }) } };
        add(d.hero, 'Day ' + d.n + ' ' + d.title);
        for (const s of d.spots || []) add(s.photo, s.name);
      }
      return out;
    }
  },
  methods: {
    mapStops(n) {
      const raw = (this.D && this.D.map && this.D.map[n]) || [], out = [];
      for (const p of raw) { const q = out[out.length - 1]; if (!q || q.name !== p.name || distM(q, p) > 60) out.push(p) }
      return out;
    },
    mapSegs(n) {
      const s = this.mapStops(n), g = [];
      for (let i = 1; i < s.length; i++) { const d = distM(s[i - 1], s[i]), k = n + ':' + ll(s[i - 1]) + '>' + ll(s[i]); g.push({ a: s[i - 1], b: s[i], d, k, mode: this.modes[k] || (d < WALK ? 'walk' : 'transit') }) }
      return g;
    },
    setMode(g, m) { this.modes = { ...this.modes, [g.k]: m }; store.set('h_modes', JSON.stringify(this.modes)) },
    placeUrl(p) { return GM + '/search/?api=1&query=' + (p.pid ? gq(p) + '&query_place_id=' + p.pid : p.q ? gq(p) : ll(p)) },
    goMap(n) { location.hash = 'map-' + n },
    legsOn(date) { return (this.D && this.D.legs || []).filter(l => l.date === date).sort((a, b) => toMin(a.plan || '00:00') - toMin(b.plan || '00:00')) },
    async unlock(person, pw, quiet) {
      this.busy = true; this.err = quiet ? '' : '解鎖中…';
      try {
        const D = await decrypt(person, pw);
        if (this.rem || quiet) { store.set('h_who', person); store.set('h_pw', pw) }
        this.D = D; this.err = '';
        await nextTick();
        if (!location.hash) { const t = D.days.find(d => d.date === this.today); if (t) location.hash = 'day-' + t.n }
        this.route(); this.markChip();
      } catch (e) {
        this.err = e.message === 'load' ? '讀取失敗，請檢查網路後再試一次。' : '密碼不對，請再試一次。';
        if (quiet) store.del('h_pw');
      } finally { this.busy = false }
    },
    logout() { store.del('h_pw'); location.hash = ''; location.reload() },
    show(v) { this.view = v; if (v !== 'plan') scrollTo(0, 0) },
    route() {
      if (!this.D) return;
      const h = location.hash.slice(1), m = h.match(/^day-(\d)$/);
      const mm = h.match(/^map(?:-(\d))?$/);
      if (mm) { if (mm[1]) this.md = +mm[1]; else { const t = this.D.days.find(d => d.date === this.today); if (t) this.md = t.n } this.show('map'); return }
      if (m) { this.show('plan'); nextTick(() => { const el = document.getElementById(h); if (el) el.scrollIntoView() }); return }
      this.show(['tix', 'pass', 'info'].includes(h) ? h : 'plan');
    },
    go(v) { location.hash = v === 'plan' ? '' : v; if (v === 'plan') this.route() },
    goDay(n) { history.replaceState(null, '', '#day-' + n); const el = document.getElementById('day-' + n); if (el) el.scrollIntoView() },
    markChip() {
      if (!this.D) return;
      let cur = 1;
      for (const d of this.D.days) { const el = document.getElementById('day-' + d.n); if (el && el.getBoundingClientRect().top < innerHeight * 0.45) cur = d.n }
      if (cur !== this.cur) {
        this.cur = cur;
        nextTick(() => {
          const bar = this.$refs.chips; if (!bar) return;
          const c = bar.querySelector(`.chip[data-n="${cur}"]`); if (!c) return;
          const l = c.offsetLeft - bar.offsetLeft, r = l + c.offsetWidth;
          if (l < bar.scrollLeft) bar.scrollLeft = l - 8; else if (r > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = r - bar.clientWidth + 8;
        });
      }
    },
    tkIdx(k) { return k && this.D && this.D.tickets ? this.D.tickets.findIndex(t => t.label.includes(k)) : -1 },
    openV(i) {
      const T = this.D.tickets; this.vi = (i + T.length) % T.length; this.vt = T[this.vi];
      const d = this.$refs.viewer; if (!d.open) d.showModal();
      nextTick(() => { if (this.$refs.vbody) this.$refs.vbody.scrollTop = 0 });
    }
  },
  mounted() {
    addEventListener('hashchange', () => this.route());
    addEventListener('scroll', () => { if (this.D && this.view === 'plan') this.markChip() }, { passive: true });
    setInterval(() => { this.now = jpNow() }, 30000);
    const w = store.get('h_who'), p = store.get('h_pw');
    if (w && p) { this.rem = true; this.unlock(w, p, true) }
  }
}).mount('#root');
})();
