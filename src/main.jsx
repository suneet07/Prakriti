// main.jsx
// -----------------------------------------------------------------------------
// Entry point: mounts <App /> into #root and loads global styles once.
// -----------------------------------------------------------------------------
import React from 'react';
import ReactDOM from 'react-dom/client';
import { GoogleOAuthProvider } from '@react-oauth/google';
import App from './App.jsx';
// Self-hosted variable fonts (bundled by Vite, no Google request at runtime):
//  - Bricolage Grotesque: characterful display grotesk for headlines, logo and
//    marquee. "standard" = weight + width + optical-size axes in one file.
//  - Hanken Grotesk: warm, quiet sans for body text and UI.
import '@fontsource-variable/bricolage-grotesque/standard.css';
import '@fontsource-variable/hanken-grotesk/index.css';
import './styles/global.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {/* Loads Google's sign-in script once for the app. The client ID comes
        from .env (VITE_GOOGLE_CLIENT_ID); see .env.example. */}
    <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''}>
      <App />
    </GoogleOAuthProvider>
  </React.StrictMode>
);

