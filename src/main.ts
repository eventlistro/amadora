import '@fontsource-variable/cormorant-garamond';
import '@fontsource-variable/cormorant-garamond/wght-italic.css';
import '@fontsource-variable/inter';
import './style.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import manifest from '../public/frames/manifest.json';
import { SITE, LINKS, PRODUCTS, whatsappLink } from './config';

gsap.registerPlugin(ScrollTrigger);

const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll(s)] as T[];

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ───────────────────────── config → DOM ───────────────────────── */
function bindConfig() {
  const links: Record<string, string> = { ...LINKS, whatsapp: whatsappLink(), email: `mailto:${SITE.email}` };
  $$<HTMLAnchorElement>('[data-link]').forEach((a) => {
    const href = links[a.dataset.link!];
    if (!href) return;
    a.href = href;
    if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
    if (a.dataset.link === 'email') a.textContent = SITE.email;
  });
  $$('[data-product]').forEach((el) => {
    const [k, f] = el.dataset.product!.split('.') as [keyof typeof PRODUCTS, string];
    const v = (PRODUCTS[k] as Record<string, string | number>)[f];
    if (v !== undefined) el.textContent = String(v);
  });
}

/* ───────────────────────── secvența de cadre ───────────────────────── */
// Un singur plan continuu: 4 clipuri lipite cu crossfade (vezi tools/extract-frames.sh).
const M = manifest as { count: number; fps: number; chapters: number[] };
const TOTAL = 4; // capitole: Lumina, Adâncimea, Reflexia, Acasă
// cadre statice pentru fiecare capitol (fallback + reduced motion)
const STILLS = ['o-lumina', 'o-adancime', 'o-reflexie', 'o-acasa'];
const FIRST = 12; // cadre încărcate înainte să dispară loader-ul (0,5 s de film; restul vin imediat după)
type Size = 'desktop' | 'mobile';
const sizeFor = (): Size => (innerWidth / innerHeight < 1 ? 'mobile' : 'desktop');

class Sequence {
  imgs: (HTMLImageElement | undefined)[];
  requested: Uint8Array;
  order: number[] = [];
  cursor = 0;
  /** cadrul afișat acum: încărcarea preferă fereastra de după el */
  current = 0;
  running = false;
  onFrame?: (i: number) => void;
  constructor(public size: Size, public count: number) {
    this.imgs = new Array(count);
    this.requested = new Uint8Array(count);
    // întâi începutul, apoi pase tot mai dese peste tot filmul: orice poziție are repede un cadru apropiat
    const seen = new Set<number>();
    const push = (i: number) => { if (i < count && !seen.has(i)) { seen.add(i); this.order.push(i); } };
    for (let i = 0; i < FIRST; i++) push(i);
    for (const step of [12, 6, 3, 1]) for (let i = 0; i < count; i += step) push(i);
  }
  src(i: number) { return `/frames/${this.size}/${String(i + 1).padStart(4, '0')}.webp`; }
  async fetch(i: number) {
    this.requested[i] = 1;
    const img = new Image();
    img.src = this.src(i);
    try { await img.decode(); this.imgs[i] = img; this.onFrame?.(i); } catch { /* rămâne fallback */ }
  }
  next(): number {
    for (let i = this.current; i < Math.min(this.count, this.current + 30); i++) if (!this.requested[i]) return i;
    while (this.cursor < this.order.length) {
      const i = this.order[this.cursor++];
      if (!this.requested[i]) return i;
    }
    return -1;
  }
  async loadFirst(onProgress: (done: number, total: number) => void) {
    let done = 0;
    const idx = Array.from({ length: Math.min(FIRST, this.count) }, (_, i) => i);
    const worker = async () => {
      for (let i = idx.shift(); i !== undefined; i = idx.shift()) { await this.fetch(i); onProgress(++done, FIRST); }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
  }
  start() {
    if (this.running) return;
    this.running = true;
    const worker = async () => { for (let i = this.next(); i >= 0; i = this.next()) await this.fetch(i); };
    for (let k = 0; k < 6; k++) worker();
  }
  nearest(i: number) {
    for (let d = 0; d < this.count; d++) {
      const a = this.imgs[i - d] ?? this.imgs[i + d];
      if (a) return a;
    }
  }
}

class Player {
  ctx: CanvasRenderingContext2D;
  seq!: Sequence;
  size!: Size;
  stills: HTMLImageElement[] = [];
  p = 0;
  last?: HTMLImageElement;
  constructor(public canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.setSize(sizeFor());
    this.resize();
  }
  setSize(size: Size) {
    if (size === this.size) return false;
    const wasRunning = this.seq?.running;
    this.size = size;
    this.stills = [];
    this.seq = new Sequence(size, M.count);
    this.seq.onFrame = (i) => { if (Math.abs(i - this.frame()) < 3) this.draw(this.p, true); };
    if (wasRunning) this.seq.start();
    return true;
  }
  frame() { return Math.round((this.p / TOTAL) * (M.count - 1)); }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(innerWidth * dpr);
    this.canvas.height = Math.round(innerHeight * dpr);
    this.last = undefined;
    this.draw(this.p, true);
  }
  still(i: number) {
    if (!this.stills[i]) {
      const img = new Image();
      img.src = `/img/${STILLS[i]}-${this.size === 'mobile' ? 800 : 1600}.webp`;
      img.onload = () => this.draw(this.p, true);
      this.stills[i] = img;
    }
    return this.stills[i].complete && this.stills[i].naturalWidth ? this.stills[i] : undefined;
  }
  /** p ∈ [0, 4] — o unitate = un capitol */
  draw(p: number, force = false) {
    this.p = p;
    const fi = this.frame();
    this.seq.current = fi;
    const img = this.seq.imgs[fi] ?? this.seq.nearest(fi) ?? this.still(Math.min(TOTAL - 1, Math.floor(p)));
    if (!img || (img === this.last && !force)) return;
    this.last = img;
    const { width: cw, height: ch } = this.canvas;
    const ctx = this.ctx;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    // telefoane mai înalte decât 9:16: cadrul se potrivește pe lățime (oglinda rămâne întreagă),
    // iar sus/jos se topește în fundal
    if (this.size === 'mobile' && cw / ch < (iw / ih) * 0.96) {
      const w = cw, h = (cw * ih) / iw;
      const y = (ch - h) * 0.42;
      ctx.fillStyle = '#0b0a09';
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(img, 0, y, w, h);
      const fade = (y0: number, y1: number) => {
        const g = ctx.createLinearGradient(0, y0, 0, y1);
        g.addColorStop(0, 'rgba(11,10,9,0)');
        g.addColorStop(1, 'rgba(11,10,9,1)');
        ctx.fillStyle = g;
        ctx.fillRect(0, Math.min(y0, y1), cw, Math.abs(y1 - y0));
      };
      fade(y + h * 0.08, y);
      fade(y + h * 0.9, y + h);
      return;
    }
    const cover = Math.max(cw / iw, ch / ih);
    const w = iw * cover, h = ih * cover;
    ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
  }
}

/* ───────────────────────── panouri (în unități de capitol, 0–4) ───────────────────────── */
// [intră, iese] — 'lumina' e vizibil de la început, 'acasa' rămâne până la final.
const PANELS: Record<string, [number, number]> = {
  lumina: [-1, 0.72],
  adancime: [1.06, 1.86],
  reflexie: [2.14, 2.86],
  acasa: [3.22, 99],
};
const SHOWN = 'inset(-20% -6% -20% -6%)'; // puțin peste margini, ca să nu taie italicele
const HIDDEN = 'inset(-20% -6% 100% -6%)';
// voal întunecat în spatele textului: [început, final, opacitate]
const SHADE: [number, number, number][] = [
  [0, 0.72, 0.55], [1.06, 1.86, 0.6], [2.14, 2.86, 0.5], [3.22, 4, 0.62],
];

function buildTimeline(player: Player) {
  const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
  tl.set({}, {}, TOTAL);

  const shade = $('#shade');
  gsap.set(shade, { opacity: 0.55 });

  for (const [name, [tin, tout]] of Object.entries(PANELS)) {
    const el = $(`[data-panel="${name}"]`);
    const reveals = $$('.reveal', el);
    const fromX = el.classList.contains('panel--right') ? 70 : el.classList.contains('panel--left') ? -70 : 0;
    if (tin >= 0) {
      gsap.set(el, { autoAlpha: 0 });
      gsap.set(reveals, { clipPath: HIDDEN, y: 24 });
      tl.set(el, { autoAlpha: 1 }, tin)
        .fromTo(el, { x: fromX }, { x: 0, duration: 0.22 }, tin)
        .to(reveals, { clipPath: SHOWN, y: 0, duration: 0.16, stagger: 0.035 }, tin);
    }
    if (tout < 50) {
      tl.fromTo(reveals, { clipPath: SHOWN, y: 0 }, { clipPath: HIDDEN, y: -16, immediateRender: false, duration: 0.12, stagger: 0.015, ease: 'power2.in' }, tout - 0.16)
        .set(el, { autoAlpha: 0 }, tout);
    }
  }
  let prev = 0;
  for (const [a, b, o] of SHADE) {
    tl.to(shade, { opacity: o, duration: Math.max(0.05, a - prev) * 0.6 }, Math.max(0, a - 0.15));
    if (b < TOTAL) tl.to(shade, { opacity: 0.12, duration: 0.15 }, b);
    prev = b;
  }
  tl.to('.cue', { autoAlpha: 0, duration: 0.1 }, 0.06);

  ScrollTrigger.create({
    trigger: '#poveste',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 0.5,
    animation: tl,
    onUpdate: (st) => {
      player.draw(st.progress * TOTAL);
      $('#progressBar').style.transform = `scaleX(${st.progress})`;
    },
  });
}

/* ───────────────── reduced motion: 4 imagini statice + cross-fade ───────────────── */
function buildReduced() {
  document.documentElement.classList.add('is-reduced');
  const box = $('#stills');
  const imgs = STILLS.map((n, i) => {
    const img = new Image();
    img.src = `/img/${n}-${sizeFor() === 'mobile' ? 800 : 1600}.webp`;
    img.alt = '';
    if (i === 0) img.classList.add('is-on');
    box.append(img);
    return img;
  });
  const panels = Object.entries(PANELS).map(([n, r]) => [$(`[data-panel="${n}"]`), r] as const);
  ScrollTrigger.create({
    trigger: '#poveste',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (st) => {
      const p = st.progress * TOTAL;
      const still = Math.min(STILLS.length - 1, Math.floor(p));
      imgs.forEach((img, i) => img.classList.toggle('is-on', i === still));
      panels.forEach(([el, [a, b]]) => el.classList.toggle('is-on', p >= Math.max(0, a) - 0.001 && p < b));
    },
  });
  panels[0][0].classList.add('is-on');
}

/* ───────────────────────── header, ancore, formular ───────────────────────── */
function chrome(lenis?: Lenis) {
  const hdr = $('#hdr');
  ScrollTrigger.create({
    trigger: '#shop',
    start: 'top 72px',
    onToggle: (st) => hdr.classList.toggle('is-solid', st.isActive),
  });
  ScrollTrigger.create({
    trigger: '#poveste',
    start: 'top+=80 top',
    end: 'bottom top',
    onToggle: (st) => hdr.classList.toggle('is-scrolled', st.isActive),
  });

  $$<HTMLAnchorElement>('a[href^="#"]').forEach((a) =>
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href')!;
      if (id.length < 2) return;
      const target = id === '#top' ? 0 : $(id);
      if (target === null) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(target, { duration: 1.6 });
      else if (target === 0) scrollTo({ top: 0 });
      else target.scrollIntoView();
      if (target !== 0) history.replaceState(null, '', id);
    }),
  );

  const form = $<HTMLFormElement>('#contactForm');
  const status = $('#formStatus');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) {
      status.textContent = 'Completează numele, un e-mail valid și mesajul.';
      form.reportValidity();
      return;
    }
    const data = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if (!SITE.contactEndpoint) {
      const body = `${data.mesaj}\n\n— ${data.nume} (${data.email})`;
      location.href = `mailto:${SITE.email}?subject=${encodeURIComponent('Mesaj de pe amadora.ro')}&body=${encodeURIComponent(body)}`;
      status.textContent = 'Ți-am deschis aplicația de e-mail cu mesajul completat.';
      return;
    }
    status.textContent = 'Se trimite…';
    try {
      const r = await fetch(SITE.contactEndpoint, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      if (!r.ok) throw new Error();
      form.reset();
      status.textContent = 'Mulțumim! Îți răspundem cât de curând.';
    } catch {
      status.textContent = 'Nu am reușit să trimitem mesajul. Scrie-ne direct pe e-mail.';
    }
  });
}

/* ───────────────────────── shop reveals ───────────────────────── */
function shopReveals() {
  if (reduced) return;
  $$('.shop .section__head, .product, .cat, .step, .atelier__media, .atelier__text, .contact__intro, .form').forEach((el) => {
    gsap.from(el, {
      opacity: 0, y: 28, duration: 0.9, ease: 'power2.out',
      scrollTrigger: { trigger: el, start: 'top 88%', once: true },
    });
  });
}

/* ───────────────────────── boot ───────────────────────── */
async function boot() {
  bindConfig();
  const loader = $('#loader');
  const fill = $('#loaderFill');
  history.scrollRestoration = 'manual';
  scrollTo(0, 0);

  let lenis: Lenis | undefined;
  if (!reduced) {
    lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis!.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }
  document.documentElement.classList.add('is-loading');

  if (reduced) {
    buildReduced();
    await new Promise((r) => setTimeout(r, 300));
  } else {
    const player = new Player($<HTMLCanvasElement>('#canvas'));
    const t0 = performance.now();
    await player.seq.loadFirst((d, n) => (fill.style.transform = `scaleX(${d / n})`));
    player.draw(0, true);
    const wait = 700 - (performance.now() - t0);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    buildTimeline(player);
    // restul filmului se încarcă la primul gest (sau după câteva secunde): LCP-ul rămâne rapid
    const kick = () => player.seq.start();
    ['wheel', 'touchstart', 'keydown', 'scroll'].forEach((ev) => addEventListener(ev, kick, { once: true, passive: true }));
    setTimeout(kick, 5000);

    let rt = 0;
    addEventListener('resize', () => {
      clearTimeout(rt);
      rt = window.setTimeout(() => {
        player.setSize(sizeFor());
        player.resize();
      }, 150);
    });
  }

  chrome(lenis);
  shopReveals();
  loader.classList.add('is-done');
  document.documentElement.classList.remove('is-loading');
  lenis?.start();
  ScrollTrigger.refresh();

  if (!reduced) {
    // doar transform: titlul e deja pictat sub loader (LCP rapid)
    gsap.from('[data-panel="lumina"] .reveal', { y: 36, duration: 1.4, stagger: 0.12, ease: 'power3.out', delay: 0.1 });
    gsap.from('.hdr', { opacity: 0, y: -12, duration: 1, delay: 0.6, ease: 'power2.out' });
  }
}

boot();
