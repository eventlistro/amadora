# AMADORA — site cinematic cu scrollytelling

Landing page pentru [amadora.ro](https://amadora.ro): povestea Oglinzii Chevron într-un singur plan continuu,
dirijat de scroll (Lumina → Adâncimea → Reflexia → Acasă), redat cadru cu cadru pe un `<canvas>`, urmat de partea
de magazin pe fundal crem: colecția (oglinzile primele, apoi setul de șah și măsuțele), „Cum se face o oglindă”,
atelier și contact.

Stack: Vite + TypeScript, GSAP + ScrollTrigger, Lenis. Site static, fără framework.

## Rulare

```bash
npm install
npm run dev        # http://localhost:5225
npm run build      # → dist/ (static, gata de urcat pe orice hosting)
npm run preview    # servește dist/ local
```

Lighthouse (build de producție, local): desktop 100 / 100 / 100 / 100; mobil 4G obișnuit (9 Mbps) LCP 0,8 s, scor 100;
mobil „slow 4G” implicit (1,6 Mbps) performanță 92, LCP ~3,2 s (fonturile titlului). CLS 0.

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
npm run frames        # = bash tools/extract-frames.sh
```

Sursele sunt în `03-video/`: `1-lumina.mp4`, `2-adancime.mp4`, `3-reflexie.mp4`, `4-acasa.mp4`
(1920×1080, 25 fps, 8 s). Scriptul le lipește într-o singură secvență, cu un crossfade de 0,25 s (6 cadre) la
fiecare joncțiune. Nu sare cadre: primul cadru al clipului următor e cel mai apropiat de ultimul cadru al celui
anterior, iar săritul a 3 cadre producea un salt vizibil.

Rezultat:

- `public/frames/desktop/0001.webp …` 1920×1080, 24 fps, q 78 (~43 MB în total)
- `public/frames/mobile/0001.webp …` 540×960 (9:16, centrat pe oglindă), 24 fps (~15 MB)
- `public/frames/manifest.json` număr de cadre și cadrul de început al fiecărui capitol
- `public/img/o-*-{1600,800}.webp` cadre statice: capitolele (reduced motion), colecția, „Cum se face”
- `public/og.jpg` Open Graph = reflexia din clipul 3

Imaginile `public/img/k*` (rășină, rege, tabla de șah, living) vin din vechea poveste și sunt folosite doar în
colecție. Regenerează-le din `02-cadre-cheie/` doar dacă se schimbă.

## Înlocuirea unui clip

1. Pune noul fișier în `03-video/` cu **același nume**. Primul cadru trebuie să continue ultimul cadru al clipului
   anterior, altfel crossfade-ul nu mai ascunde tăietura.
2. `npm run frames`
3. Dacă s-a schimbat durata, verifică momentele textelor în `PANELS` din `src/main.ts` (unități de capitol, 0–4).

## Cum funcționează

- Loader: se încarcă primele 12 cadre, apoi apare hero-ul.
- La primul gest de scroll (sau după 5 s), restul filmului se încarcă în fundal: întâi un cadru din 12 pe tot filmul,
  apoi tot mai des; cadrele de imediat după poziția curentă au prioritate. Dacă un cadru nu e încă gata, se afișează
  cel mai apropiat cadru încărcat sau imaginea statică a capitolului.
- Pin: 750vh, scrub 0,5, Lenis.
- Pe telefoane mai înalte decât 9:16, cadrul se potrivește pe lățime (oglinda rămâne întreagă) și se topește în fundal.
- `prefers-reduced-motion`: fără canvas și fără smooth scroll; cele 4 imagini statice apar cu cross-fade.
- La build, CSS-ul e pus inline în HTML și fonturile titlurilor au preload (vezi `vite.config.ts`).

## De confirmat cu clientul

- Oglinda: 80 × 60 cm sau 80 × 50 cm (anunțul Vinted le indică pe amândouă).
- Setul de șah: 160 lei sau 120 lei.
- Numărul de WhatsApp, e-mailul, URL-urile reale din WooCommerce.
- Categoria „Măsuțe river table” folosește momentan imaginea cu rășină (`k3`); merită o fotografie reală cu o măsuță.
