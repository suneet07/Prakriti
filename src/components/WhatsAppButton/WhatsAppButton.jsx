// components/WhatsAppButton/WhatsAppButton.jsx
// -----------------------------------------------------------------------------
// Round WhatsApp button, bottom-right on every page (except checkout, where it
// would cover the order button on phones). Opens a chat with the store number
// with a ready-made first line. Pops in after a short delay.
// -----------------------------------------------------------------------------
import { motion } from 'motion/react';
import { useLocation } from 'react-router-dom';
import { CONTACT } from '../../data/contact.js';
import './WhatsAppButton.css';

const NUMBER = CONTACT.whatsappNumber; // store WhatsApp, set in data/contact.js

export default function WhatsAppButton() {
  const { pathname } = useLocation();
  if (pathname === '/checkout') return null;
  const text = encodeURIComponent('Hi Prakritik! I have a question about a gift.');
  return (
    <motion.a
      className="wa-btn"
      href={`https://wa.me/${NUMBER}?text=${text}`}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat with us on WhatsApp"
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ delay: 1.2, type: 'spring', stiffness: 260, damping: 18 }}
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.94 }}
    >
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path fill="currentColor" d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3Zm0 23.7c-2 0-4-.6-5.7-1.6l-.4-.2-3.9 1 1-3.8-.3-.4A10.7 10.7 0 1 1 16 26.7Zm5.9-8c-.3-.2-1.9-1-2.2-1-.3-.2-.5-.2-.7.1l-1 1.3c-.2.2-.4.2-.7 0a8.8 8.8 0 0 1-4.4-3.8c-.3-.6.3-.5.9-1.7.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.1 1.1-1.1 2.7s1.2 3.2 1.3 3.4c.2.2 2.3 3.5 5.6 4.9 2.1.9 2.9 1 4 .8.6-.1 1.9-.8 2.2-1.5.3-.8.3-1.4.2-1.5l-.5-.3Z" />
      </svg>
    </motion.a>
  );
}
