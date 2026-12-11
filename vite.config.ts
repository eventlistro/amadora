import { defineConfig, type Plugin } from 'vite';
import { SITE, PRODUCTS, LINKS } from './src/config';

// Injectează schema.org Product (preț în RON) din src/config.ts, ca să existe o singură sursă.
const jsonLd = () => {
  const offer = (price: number, url: string) => ({
    '@type': 'Offer',
    price: price.toFixed(2),
    priceCurrency: 'RON',
    availability: 'https://schema.org/InStock',
    url,
  });
  const data = [
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: PRODUCTS.oglinda.name,
      description: `Oglindă decorativă geometrică, ${PRODUCTS.oglinda.size}, lamele din stejar natural, șipci de pin, model chevron, ramă argintie. Lucrată manual.`,
      image: `${SITE.url}/img/k2-oglinda-studio-1600.webp`,
      brand: { '@type': 'Brand', name: SITE.name },
      material: 'Stejar natural, pin',
      offers: offer(PRODUCTS.oglinda.price, LINKS.oglinda),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: PRODUCTS.sah.name,
      description: 'Set piese de șah și dame din rășină cu glitter roz / mov, lucrat manual. Tablă din vinil rulabilă 28 × 28 cm, cutie cadou 18 × 12 × 12 cm, rege 68 mm.',
      image: `${SITE.url}/img/k5-tabla-sah-1600.webp`,
      brand: { '@type': 'Brand', name: SITE.name },
      material: 'Rășină epoxidică cu glitter',
      offers: offer(PRODUCTS.sah.price, LINKS.sah),
    },
  ];
  return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
};

// La build: CSS-ul (≈5 KB gzip) intră inline în HTML (fără cerere care blochează randarea)
// și fonturile titlului primesc <link rel=preload>.
const inlineCss = (): Plugin => ({
  name: 'amadora-inline-css',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, bundle) {
    const html = Object.values(bundle).find((f) => f.fileName === 'index.html');
    if (!html || html.type !== 'asset') return;
    let src = String(html.source);
    for (const f of Object.values(bundle)) {
      if (f.type === 'asset' && f.fileName.endsWith('.css')) {
        const tag = new RegExp(`<link rel="stylesheet"[^>]*href="/${f.fileName}"[^>]*>`);
        if (tag.test(src)) {
          src = src.replace(tag, () => `<style>${String(f.source)}</style>`);
          delete bundle[f.fileName];
        }
      }
    }
    const fonts = Object.keys(bundle).filter((n) => /(cormorant-garamond-latin-wght-(normal|italic)|inter-latin-wght-normal)-.*\.woff2$/.test(n));
    const preloads = fonts.map((n) => `<link rel="preload" as="font" type="font/woff2" href="/${n}" crossorigin>`).join('');
    html.source = src.replace('</title>', `</title>${preloads}`);
  },
});

export default defineConfig({
  plugins: [{ name: 'amadora-jsonld', transformIndexHtml: (html) => html.replace('<!--JSONLD-->', jsonLd()) }, inlineCss()],
  build: { target: 'es2020', assetsInlineLimit: 0 },
});
