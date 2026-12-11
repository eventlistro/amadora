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

/* ───────────────────────── secvențe de cadre ───────────────────────── */
const CLIPS = ['01-lemn-oglinda', '02-in-oglinda', '03-rasina-rege', '04-tabla-sah', '05-living-final'] as const;
// cadru-cheie folosit ca poster / fallback pentru începutul fiecărui clip (+ finalul)
const STILLS = ['k1-stejar-macro', 'k2-oglinda-studio', 'k3-rasina', 'k4-rege-roz', 'k5-tabla-sah', 'k6-living'];
type Size = 'desktop' | 'mobile';
const sizeFor = (): Size => (innerWidth / innerHeight < 1 ? 'mobile' : 'desktop');

class Clip {
  imgs: (HTMLImageElement | undefined)[];
  promise?: Promise<void>;
  constructor(public name: string, public size: Size, public count: number) {
    this.imgs = new Array(count);
  }
  src(i: number) { return `/frames/${this.name}/${this.size}/${String(i + 1).padStart(4, '0')}.webp`; }
  load(onProgress?: (done: number, total: number) => void) {
    if (this.promise) return this.promise;
    let next = 0, done = 0;
    const worker = async () => {
      while (next < this.count) {
        const i = next++;
        const img = new Image();
        img.src = this.src(i);
        try { await img.decode(); this.imgs[i] = img; } catch { /* cadru lipsă: rămâne fallback */ }
        onProgress?.(++done, this.count);
      }
    };
    this.promise = Promise.all(Array.from({ length: 6 }, worker)).then(() => undefined);
    return this.promise;
  }
  /** cel mai apropiat cadru deja încărcat */
  nearest(i: number) {
    for (let d = 0; d < this.count; d++) {
      const a = this.imgs[i - d] ?? this.imgs[i + d];
      if (a) return a;
    }
  }
}

class Player {
  ctx: CanvasRenderingContext2D;
  clips: Clip[] = [];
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
    this.size = size;
    const m = manifest as Record<string, Record<Size, number>>;
    this.clips = CLIPS.map((n) => new Clip(n, size, m[n][size]));
    return true;
  }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(innerWidth * dpr);
    this.canvas.height = Math.round(innerHeight * dpr);
    this.last = undefined;
    this.draw(this.p, true);
  }
  /** asigură încărcarea clipului curent și a celui următor */
  prefetch(clip: number) {
    this.clips[clip]?.load().then(() => this.draw(this.p, true));
    this.clips[clip + 1]?.load();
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
  /** p ∈ [0, CLIPS.length] — unitatea k = clipul k */
  draw(p: number, force = false) {
    this.p = p;
    const ci = Math.min(this.clips.length - 1, Math.max(0, Math.floor(p)));
    const clip = this.clips[ci];
    const local = Math.min(1, p - ci);
    const fi = Math.round(local * (clip.count - 1));
    const img = clip.imgs[fi] ?? clip.nearest(fi) ?? this.still(ci);
    if (!img || (img === this.last && !force)) return;
    this.last = img;
    const { width: cw, height: ch } = this.canvas;
    const ctx = this.ctx;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const cover = Math.max(cw / iw, ch / ih);
    if (this.size === 'desktop' || cw / ch > 0.85) {
      const w = iw * cover, h = ih * cover;
      ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
      return;
    }
    // telefon: cadrul ocupă ~60% din înălțime, sus, și se topește în fundal — produsul rămâne întreg,
    // textul stă dedesubt pe fundal închis.
    const h = ch * 0.6, w = Math.max(cw, h * (iw / ih));
    const x = (cw - w) / 2, y = ch * 0.36 - h / 2;
    ctx.fillStyle = '#0b0a09';
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, x, y, w, h);
    const fade = (y0: number, y1: number) => {
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, 'rgba(11,10,9,0)');
      g.addColorStop(1, 'rgba(11,10,9,1)');
      ctx.fillStyle = g;
      ctx.fillRect(0, Math.min(y0, y1), cw, Math.abs(y1 - y0));
    };
    fade(y + h * 0.2, y);
    fade(y + h * 0.62, y + h);
  }
}

/* ───────────────────────── panouri (în unități de clip) ───────────────────────── */
// [intră, iese] — povestea are 5 unități; 'hero' e vizibil de la început, 'final' rămâne.
const PANELS: Record<string, [number, number]> = {
  hero: [-1, 0.5],
  oglinda: [0.62, 1.3],
  tranzitie: [1.42, 1.9],
  rasina: [2.12, 2.88],
  sah: [3.18, 4.08],
  final: [4.42, 99],
};
const TOTAL = CLIPS.length;
const SHOWN = 'inset(-20% -6% -20% -6%)'; // puțin peste margini, ca să nu taie italicele
// voal întunecat în spatele textului: [început, final, opacitate]
const SHADE: [number, number, number][] = [
  [0, 0.5, 0.55], [0.62, 1.3, 0.6], [1.42, 1.9, 0.35], [2.12, 2.88, 0.6], [3.18, 4.08, 0.6], [4.42, 5, 0.7],
];

function buildTimeline(player: Player) {
  const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
  tl.set({}, {}, TOTAL); // durata exactă = 5 unități

  const shade = $('#shade');
  gsap.set(shade, { opacity: 0.55, '--side': 'center' });

  for (const [name, [tin, tout]] of Object.entries(PANELS)) {
    const el = $(`[data-panel="${name}"]`);
    const reveals = $$('.reveal', el);
    const fromX = el.classList.contains('panel--right') ? 70 : el.classList.contains('panel--left') ? -70 : 0;
    if (tin >= 0) {
      gsap.set(el, { autoAlpha: 0 });
      gsap.set(reveals, { clipPath: 'inset(-20% -6% 100% -6%)', y: 24 });
      tl.set(el, { autoAlpha: 1 }, tin)
        .fromTo(el, { x: fromX }, { x: 0, duration: 0.22 }, tin)
        .to(reveals, { clipPath: SHOWN, y: 0, duration: 0.16, stagger: 0.035 }, tin);
    }
    if (tout < 50) {
      tl.fromTo(reveals, { clipPath: SHOWN, y: 0 }, { clipPath: 'inset(-20% -6% 100% -6%)', y: -16, immediateRender: false, duration: 0.12, stagger: 0.015, ease: 'power2.in' }, tout - 0.16)
        .set(el, { autoAlpha: 0 }, tout);
    }
  }
  // voalul urmează panourile
  let prev = 0;
  for (const [a, b, o] of SHADE) {
    tl.to(shade, { opacity: o, duration: Math.max(0.05, a - prev) * 0.6 }, Math.max(0, a - 0.15));
    tl.to(shade, { opacity: 0.12, duration: 0.15 }, b);
    prev = b;
  }
  // indicatorul de scroll dispare imediat
  tl.to('.cue', { autoAlpha: 0, duration: 0.1 }, 0.08);

  ScrollTrigger.create({
    trigger: '#poveste',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    animation: tl,
    onUpdate: (st) => {
      const p = st.progress * TOTAL;
      player.draw(p);
      player.prefetch(Math.min(TOTAL - 1, Math.floor(p)));
      $('#progressBar').style.transform = `scaleX(${st.progress})`;
    },
  });
}

/* ───────────────── reduced motion: cadre-cheie + cross-fade ───────────────── */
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
      const still = Math.min(STILLS.length - 1, Math.round(p));
      imgs.forEach((img, i) => img.classList.toggle('is-on', i === still));
      panels.forEach(([el, [a, b]]) => el.classList.toggle('is-on', p >= a && p < b));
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
  $$('.shop .section__head, .product, .cat, .atelier__media, .atelier__text, .contact__intro, .form').forEach((el) => {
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
    await player.clips[0].load((d, n) => (fill.style.transform = `scaleX(${d / n})`));
    player.draw(0, true);
    const wait = 700 - (performance.now() - t0);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    buildTimeline(player);
    // clipul 2 începe să se încarce la primul gest de scroll (sau după câteva secunde de pauză)
    let started = false;
    const kick = () => {
      if (started) return;
      started = true;
      player.prefetch(0);
    };
    ['wheel', 'touchstart', 'keydown', 'scroll'].forEach((ev) => addEventListener(ev, kick, { once: true, passive: true }));
    setTimeout(kick, 6000);

    let rt = 0;
    addEventListener('resize', () => {
      clearTimeout(rt);
      rt = window.setTimeout(() => {
        if (player.setSize(sizeFor())) {
          player.stills = [];
          player.prefetch(Math.min(TOTAL - 1, Math.floor(player.p)));
        }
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
    gsap.from('.panel--hero .reveal', { y: 36, duration: 1.4, stagger: 0.12, ease: 'power3.out', delay: 0.1 });
    gsap.from('.hdr', { opacity: 0, y: -12, duration: 1, delay: 0.6, ease: 'power2.out' });
  }
}

boot();
