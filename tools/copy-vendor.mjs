// Salin Leaflet dari node_modules ke public/vendor agar situs 100% statis (tanpa CDN).
import { cpSync, mkdirSync } from 'node:fs';
const dst = 'public/vendor/leaflet';
mkdirSync(dst, { recursive: true });
for (const f of ['leaflet.js', 'leaflet.css']) cpSync(`node_modules/leaflet/dist/${f}`, `${dst}/${f}`);
cpSync('node_modules/leaflet/dist/images', `${dst}/images`, { recursive: true });
console.log('Leaflet disalin ke', dst);
