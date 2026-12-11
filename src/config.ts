// Toate linkurile și datele de business într-un singur loc.
// Când magazinul WooCommerce de pe amadora.ro e gata, înlocuiește URL-urile de mai jos.

export const SITE = {
  name: 'AMADORA',
  url: 'https://amadora.ro',
  slogan: 'Lemn, formă și caracter.',
  email: 'contact@amadora.ro', // TODO: de confirmat cu clientul
  // Număr în format internațional, fără + și spații (ex. 40712345678). Gol = butonul WhatsApp duce la #contact.
  whatsapp: '', // TODO: numărul de WhatsApp al atelierului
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
  oglinda: {
    name: 'Oglinda Chevron',
    price: 380, // lei
    size: '80 × 60 cm', // ATENȚIE: anunțul Vinted indică și 80 × 50 cm — de confirmat
  },
  sah: {
    name: 'Setul de șah Roz & Mov',
    price: 160, // lei — ATENȚIE: în descrierea Vinted apare și 120 lei — de confirmat
  },
};

/** Link WhatsApp cu mesaj precompletat; cade pe #contact dacă nu există număr. */
export function whatsappLink(message = 'Bună! Aș dori detalii despre produsele AMADORA.'): string {
  if (!SITE.whatsapp) return '#contact';
  return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(message)}`;
}
