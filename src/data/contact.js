// data/contact.js
// -----------------------------------------------------------------------------
// ONE place for the store's contact details. The footer, Contact page,
// floating WhatsApp button and Corporate section/page all read from here.
//
// PLACEHOLDERS: the old details (copied from another site) were removed.
// Replace every value below with Prakritik's real details before launch.
// -----------------------------------------------------------------------------

// Phone in the format people read, e.g. '+91 98765 43210'.
const PHONE_DISPLAY = '+91 XXXXX XXXXX';
// Same number as digits only, with country code and no '+' (used by tel: and WhatsApp).
const PHONE_DIGITS = '910000000000';

export const CONTACT = {
  email: 'hello@yourdomain.com',
  phone: PHONE_DISPLAY,
  phoneHref: `tel:+${PHONE_DIGITS}`,
  whatsappNumber: PHONE_DIGITS,
  whatsapp: `https://wa.me/${PHONE_DIGITS}`,
  address: 'Studio address, City, State PIN',
  // Short version for the footer.
  addressShort: 'City, State PIN',
  // Google Maps link for the address (search link is fine).
  mapHref: 'https://maps.google.com/?q=Studio+address',
  hours: 'Monday to Saturday, 10:00 AM to 7:00 PM IST',
};
