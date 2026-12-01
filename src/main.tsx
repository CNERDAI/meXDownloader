import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { readVersionFromIndexHtml } from './constants';

const initialVersion = readVersionFromIndexHtml();
document.title = `meXDownloader v${initialVersion}`;
let verMeta = document.querySelector('meta[name="application-version"]');
if (!verMeta) {
  verMeta = document.createElement('meta');
  verMeta.setAttribute('name', 'application-version');
  document.head.appendChild(verMeta);
}
verMeta.setAttribute('content', initialVersion);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
