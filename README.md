# AMADORA — site cinematic cu scrollytelling

Landing page pentru [amadora.ro](https://amadora.ro): cinci clipuri legate într-o singură mișcare de cameră
(lemn → oglindă → rășină → rege → tabla de șah → living), redate cadru cu cadru pe un `<canvas>` în funcție de scroll,
urmate de partea de magazin pe fundal crem.

Stack: Vite + TypeScript, GSAP + ScrollTrigger, Lenis. Site static, fără framework.

## Rulare

```bash
npm install
npm run dev        # http://localhost:5225
npm run build      # → dist/ (static, gata de urcat pe orice hosting)
npm run preview    # servește dist/ local
```

Lighthouse mobil (build de producție, local): performanță 90–92, accesibilitate 100, best practices 100, SEO 100.

## Unde se schimbă ce

| Ce | Unde |
|---|---|
| Linkuri produse, categorii, coș, WhatsApp, e-mail, endpoint formular | `src/config.ts` |
| Prețuri, dimensiuni, nume produse (și schema.org Product) | `src/config.ts` → `PRODUCTS` |
| Texte | `index.html` |
| Momentul în care apare fiecare text în poveste | `src/main.ts` → `PANELS` (unități de clip, 0–5) |
| Culori, fonturi, layout | `src/style.css` |

Formularul de contact: dacă `SITE.contactEndpoint` e gol, deschide aplicația de e-mail cu mesajul completat;
dacă pui un endpoint (Formspree, WP REST etc.), trimite JSON prin POST.

## Regenerarea cadrelor

Necesită `ffmpeg` și `cwebp` (`brew install ffmpeg webp`).

```bash
npm run frames                       # toate clipurile + imagini statice + og.jpg
bash tools/extract-frames.sh 03-rasina-rege   # doar un clip
```

Rezultat:

- `public/frames/<clip>/desktop/0001.webp …` lățime 1276 px (lățimea nativă a sursei), 24 fps
- `public/frames/<clip>/mobile/0001.webp …` 800×600 (4:3, decupaj central), 15 fps
- `public/frames/manifest.json` numărul de cadre per clip (citit de `main.ts`)
- `public/img/k*-{1600,800}.webp` cadrele-cheie din `02-cadre-cheie/` (postere, fallback, produse)
- `public/og.jpg` imaginea Open Graph

De ce nu 1600 px / 9:16, cum cerea briefing-ul: sursele au 1276×720, deci 1600 px ar fi fost upscale
(mai mulți KB, zero detaliu). Pe telefon, un decupaj 9:16 tăia oglinda și tabla de șah, așa că pe ecranele
portret cadrul 4:3 e desenat în partea de sus, cu fade în fundal, iar textul stă dedesubt.

## Înlocuirea unui clip

1. Pune noul fișier în `03-video/` cu **același nume** (ex. `03-video/04-tabla-sah.mp4`).
   Primul cadru trebuie să fie identic cu ultimul cadru al clipului anterior, iar ultimul cu primul al celui următor,
   altfel se vede tăietura.
2. `bash tools/extract-frames.sh 04-tabla-sah`
3. Dacă s-a schimbat durata, ajustează momentele textelor în `PANELS` din `src/main.ts`.
4. Dacă vrei alt poster/fallback, înlocuiește PNG-ul din `02-cadre-cheie/` și rulează `npm run frames`.

Pentru un clip în plus: adaugă numele în `CLIPS` (în `tools/extract-frames.sh` și `src/main.ts`), un cadru-cheie în
`STILLS`, și mărește înălțimea `.story` din `src/style.css` (`calc(<nr clipuri> * 250vh + 100vh)`).

## Cum funcționează

- Loader: se încarcă toate cadrele clipului 1, apoi apare hero-ul.
- Clipul următor se preîncarcă la primul gest de scroll; pe parcurs, se încarcă mereu clipul curent și cel următor.
  Dacă un cadru nu e încă gata, se afișează cel mai apropiat încărcat sau cadrul-cheie.
- `prefers-reduced-motion`: fără canvas și fără smooth scroll; cadrele-cheie apar cu cross-fade, iar textele doar apar.
- La build, CSS-ul e pus inline în HTML și fonturile titlurilor au preload (vezi `vite.config.ts`).

## De confirmat cu clientul

- Oglinda: 80 × 60 cm sau 80 × 50 cm (anunțul Vinted le indică pe amândouă).
- Setul de șah: 160 lei sau 120 lei.
- Numărul de WhatsApp, e-mailul, URL-urile reale din WooCommerce.
- Categoria „Măsuțe river table” folosește momentan imaginea cu rășină (`k3`); merită o fotografie reală cu o măsuță.
