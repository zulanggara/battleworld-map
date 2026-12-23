// Membuat halaman per bahasa (SEO): public/index.html (id), public/en/index.html (en),
// plus sitemap.xml & robots.txt. Jalankan: npm run pages   (SITE_URL=https://domainmu npm run pages)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import vm from 'node:vm';

const SITE = (process.env.SITE_URL || 'https://battleworld-map.pages.dev').replace(/\/$/, '');
const J = p => JSON.parse(readFileSync(p, 'utf8'));
const tpl = readFileSync('tools/page.template.html', 'utf8');
const en = J('public/data/i18n/en.json');
const maps = ['bw2015', 'bw1984', 'bwmcu'].map(id => J(`public/data/${id}.json`));
const glossary = J('public/data/glossary.json');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function dict(pathname) {
  const ctx = { window: {}, location: { pathname } }; vm.createContext(ctx);
  vm.runInContext(readFileSync('public/js/i18n.js', 'utf8'), ctx); return ctx.window.BWi18n.t;
}
const META = {
  id: {
    path: '/', ogLocale: 'id_ID', ogLocaleAlt: 'en_US', h1: 'Peta Interaktif Battleworld — Secret Wars',
    title: 'Peta Battleworld Interaktif — Secret Wars 2015 & 1984 | Battleworld Atlas',
    desc: 'Jelajahi peta interaktif Battleworld Marvel ala Google Maps: 41 domain resmi Secret Wars (2015), planet Beyonder (1984), mode globe 3D, karakter, glosarium lore, dan alur cerita per isu.',
    keywords: 'Battleworld, peta Battleworld, Secret Wars 2015, Secret Wars 1984, Doom, Marvel, domain Battleworld, The Shield, Doomstadt, glosarium Marvel',
    tagline: 'Peta interaktif Secret Wars', listTitle: 'Domain di Battleworld', termsTitle: 'Glosarium'
  },
  en: {
    path: '/en/', ogLocale: 'en_US', ogLocaleAlt: 'id_ID', h1: 'Interactive Battleworld Map — Secret Wars',
    title: 'Interactive Battleworld Map — Secret Wars 2015 & 1984 | Battleworld Atlas',
    desc: 'Explore an interactive, Google-Maps-style map of Marvel\'s Battleworld: all 41 official Secret Wars (2015) domains, the Beyonder\'s 1984 planet, a 3D globe mode, characters, a lore glossary and an issue-by-issue story timeline.',
    keywords: 'Battleworld, Battleworld map, Secret Wars 2015, Secret Wars 1984, God Emperor Doom, Marvel, Battleworld domains, The Shield, Doomstadt, Marvel glossary',
    tagline: 'Interactive Secret Wars map', listTitle: 'Domains of Battleworld', termsTitle: 'Glossary'
  }
};
const alternates = ['  <link rel="alternate" hreflang="id" href="' + SITE + '/">', '  <link rel="alternate" hreflang="en" href="' + SITE + '/en/">', '  <link rel="alternate" hreflang="x-default" href="' + SITE + '/">'].join('\n');

for (const [lang, m] of Object.entries(META)) {
  const t = dict(m.path);
  const L = (map, kind, id, field, fallback) => lang === 'en' ? (en[map]?.[kind]?.[id]?.[field] ?? fallback) : fallback;
  const url = SITE + m.path;
  const noscript = maps.map(mp => {
    const title = lang === 'en' ? en[mp.id].title : mp.title, sub = lang === 'en' ? en[mp.id].subtitle : mp.subtitle;
    return `    <section><h2>${esc(title)}</h2><p>${esc(sub)}</p><h3>${m.listTitle}</h3><ul>` +
      mp.domains.map(d => `<li><a href="${m.path}#${mp.id}/${d.id}"><b>${esc(L(mp.id, 'domains', d.id, 'name', d.name))}</b></a> — ${esc(L(mp.id, 'domains', d.id, 'desc', d.desc))}</li>`).join('') + '</ul></section>';
  }).join('\n') + `\n    <section><h2>${m.termsTitle}</h2><dl>${glossary.terms.map(x => `<dt>${esc(x.term[lang])}</dt><dd>${esc(x.def[lang])}</dd>`).join('')}</dl></section>`;
  const jsonld = JSON.stringify({
    '@context': 'https://schema.org', '@graph': [
      { '@type': 'WebSite', '@id': SITE + '/#site', url: SITE + '/', name: 'Battleworld Atlas', inLanguage: ['id', 'en'] },
      { '@type': 'WebApplication', name: 'Battleworld Atlas', url, inLanguage: lang, applicationCategory: 'ReferenceApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript',
        description: m.desc, isPartOf: { '@id': SITE + '/#site' }, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        about: [{ '@type': 'CreativeWorkSeries', name: 'Secret Wars (2015)' }, { '@type': 'CreativeWorkSeries', name: 'Marvel Super Heroes Secret Wars (1984)' }] },
      { '@type': 'DefinedTermSet', name: `Battleworld — ${m.termsTitle}`, inLanguage: lang, hasDefinedTerm: glossary.terms.map(x => ({ '@type': 'DefinedTerm', name: x.term[lang], description: x.def[lang] })) }
    ]
  }).replace(/</g, '\\u003c');
  const html = tpl
    .replace(/\{\{t:(\w+)\}\}/g, (_, k) => esc(t(k)))
    .replace('{{alternates}}', alternates).replace('{{noscript}}', noscript).replace('{{jsonld}}', jsonld)
    .replace(/\{\{(\w+)\}\}/g, (_, k) => k === 'lang' ? lang : k === 'site' ? SITE : k === 'canonical' ? url : esc(m[k] ?? ''));
  const out = lang === 'id' ? 'public/index.html' : `public/${lang}/index.html`;
  mkdirSync(out.replace(/\/[^/]+$/, ''), { recursive: true }); writeFileSync(out, html);
  console.log('ditulis', out);
}
const today = new Date().toISOString().slice(0, 10);
const alt = `\n    <xhtml:link rel="alternate" hreflang="id" href="${SITE}/"/>\n    <xhtml:link rel="alternate" hreflang="en" href="${SITE}/en/"/>\n    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}/"/>`;
writeFileSync('public/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url><loc>${SITE}/</loc><lastmod>${today}</lastmod>${alt}
  </url>
  <url><loc>${SITE}/en/</loc><lastmod>${today}</lastmod>${alt}
  </url>
</urlset>
`);
writeFileSync('public/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log('ditulis public/sitemap.xml, public/robots.txt');
