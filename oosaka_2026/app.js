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
  components: { SpotHead, GuideStep, TransitLeg },
  data() {
    return {
      D: null, who: store.get('h_who') || 'vincent', pw: '', rem: false, busy: false, err: '',
      view: 'plan', cur: 1, vi: 0, vt: null, now: jpNow(),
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
