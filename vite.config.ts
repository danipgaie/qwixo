import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const sw = (): Plugin => ({
  name: 'sw', enforce: 'post',
  generateBundle(_, bundle) {
    const files = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', ...Object.keys(bundle)];
    const cache = `quixo-${Object.keys(bundle).join('').replace(/[^\w]/g, '')}`;
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const C='${cache}',F=${JSON.stringify([...new Set(files)])};
addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('quixo-')&&x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>e.respondWith(caches.match(e.request,{ignoreSearch:true,ignoreVary:true}).then(r=>r||fetch(e.request))));` });
  },
});
export default defineConfig({ base: process.env.BASE_PATH || './', plugins: [react(), sw()] });
