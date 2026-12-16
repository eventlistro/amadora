// Toate linkurile și datele de business într-un singur loc.
// Când magazinul WooCommerce de pe amadora.ro e gata, înlocuiește URL-urile de mai jos.

export const SITE = {
  name: 'AMADORA',
  url: 'https://amadora.ro',
  slogan: 'Lemn, formă și caracter.',
  email: 'contact@amadora.ro', // TODO: de confirmat cu clientul
  // Număr în format internațional, fără + și spații (ex. 40712345678). Gol = butonul WhatsApp duce la #contact.
  whatsapp: '40721091412', // din materialele de pe Drive (0721 091 412). TODO: de confirmat că e pe WhatsApp
  instagram: '', // TODO
  // Endpoint pentru formularul de contact (Formspree, Netlify Forms, WP REST…). Gol = se deschide clientul de e-mail.
  contactEndpoint: '',
};

export const LINKS = {
  oglinda: 'https://amadora.ro/produs/oglinda-chevron', // TODO: URL produs WooCommerce
  sah: 'https://amadora.ro/produs/set-sah-roz-mov', // TODO: URL produs WooCommerce
  colectie: '#colectie',
  oglinzi: 'https://amadora.ro/categorie/oglinzi-geometrice', // TODO
  masute: 'https://amadora.ro/categorie/masute-river-table', // TODO
  seturiSah: 'https://amadora.ro/categorie/seturi-de-sah', // TODO
  cos: 'https://amadora.ro/cos', // TODO
};

export const PRODUCTS = {
  sah: {
    name: 'Setul de șah Roz & Mov',
    price: 160, // lei — ATENȚIE: în descrierea Vinted apare și 120 lei — de confirmat
  },
};

/** Produsele cu preț din materialele de pe Drive: sursa pentru schema.org (vezi vite.config.ts). */
export const CATALOG: { name: string; price: number; image: string; material: string; description: string }[] = [
  { name: 'Oglinda 170 × 70 cm', price: 749, image: 'oglinda-170', material: 'Stejar, MDF', description: 'Oglindă de perete cu ramă neagră și lamele de stejar natur, albe și negre. 899 lei cu oglindă, 749 lei doar rama.' },
  { name: 'Măsuța Hexagon', price: 899, image: 'masa-hexagon', material: 'Stejar, rășină epoxidică, metal', description: 'Măsuță de cafea 100 × 60 × 42 cm din lamele de stejar și rășină, picioare metalice detașabile.' },
  { name: 'Măsuța Tricolor', price: 699, image: 'masa-tricolor', material: 'Stejar, rășină epoxidică, metal', description: 'Măsuță de cafea 100 × 60 × 42 cm, roșu, galben și albastru, din lamele de stejar și rășină.' },
  { name: 'Măsuța Geometric', price: 699, image: 'masa-geometric', material: 'Stejar, rășină epoxidică, metal', description: 'Măsuță de cafea 100 × 60 × 42 cm cu model geometric alb, negru și stejar natur.' },
  { name: 'Măsuța Marmură', price: 1200, image: 'masa-marmura', material: 'Stejar, rășină epoxidică, metal', description: 'Măsuță de cafea 100 × 60 × 42 cm cu blat din rășină cu efect de marmură.' },
  { name: 'Blat lavoar Mozaic', price: 399, image: 'lavoar-mozaic', material: 'Travertin, stejar', description: 'Blat pentru lavoar 60 × 40 × 3,5 cm, mozaic de travertin încadrat în stejar.' },
  { name: 'Blat lavoar Triunghiuri', price: 399, image: 'lavoar-triunghiuri', material: 'Stejar', description: 'Blat pentru lavoar 60 × 40 × 3,5 cm din triunghiuri de stejar.' },
  { name: 'Tablou Cuburi colorate', price: 249, image: 'tablou-cuburi', material: 'Lemn de brad, stejar', description: 'Tablou 100 × 60 cm din cuburi de lemn colorate, pe suport cu lamele de stejar alb mat.' },
  { name: 'Tablou Geometric', price: 249, image: 'tablou-geometric', material: 'Stejar', description: 'Tablou geometric 105 × 65 cm din lamele albe, negre și stejar natur.' },
];

/** Link WhatsApp cu mesaj precompletat; cade pe #contact dacă nu există număr. */
export function whatsappLink(message = 'Bună! Aș dori detalii despre produsele AMADORA.'): string {
  if (!SITE.whatsapp) return '#contact';
  return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(message)}`;
}
