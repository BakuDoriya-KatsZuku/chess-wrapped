import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { Analytics } from '@vercel/analytics/react';
import './eggs/boot';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    {/* Page views only. The query and hash hold usernames, so they are removed before sending. */}
    <Analytics beforeSend={(e) => ({ ...e, url: e.url.split(/[?#]/)[0] })} />
  </StrictMode>,
);
