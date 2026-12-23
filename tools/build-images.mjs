// Memindai public/images/** lalu menulis:
//   public/data/images.json  — daftar file gambar yang tersedia (dibaca aplikasi)
//   DAFTAR-GAMBAR.md         — checklist semua slot gambar + gambar apa yang perlu dicari
// Jalankan setiap kali menambah gambar: npm run images
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = 'public/images', EXT = /\.(jpe?g|png|webp|avif|gif)$/i;
const files = [];
const walk = d => { if (!existsSync(d)) return; for (const f of readdirSync(d, { withFileTypes: true })) {
  const p = join(d, f.name); if (f.isDirectory()) walk(p); else if (EXT.test(f.name)) files.push(p.slice(ROOT.length + 1).replace(/\\/g, '/')); } };
walk(ROOT); files.sort();
writeFileSync('public/data/images.json', JSON.stringify({ generated: new Date().toISOString(), files }, null, 1));

const J = p => JSON.parse(readFileSync(p, 'utf8'));
const maps = ['bw2015', 'bw1984', 'bwmcu'].map(id => J(`public/data/${id}.json`));
const glossary = J('public/data/glossary.json'), scenes = J('public/data/scenes.json');
const has = base => files.filter(f => f.replace(EXT, '').replace(/-\d+$/, '') === base);
const row = (base, what) => { const f = has(base); return `| ${f.length ? '✅' : '⬜'} | \`images/${base}.jpg\` | ${what} | ${f.length ? f.map(x => '`' + x + '`').join(', ') : ''} |`; };
const head = '| | Nama file | Gambar yang dibutuhkan | Terisi |\n|---|---|---|---|';

const charIndex = {};
for (const m of maps) {
  for (const [cid, c] of Object.entries(m.characters)) {
    const gid = glossary.aliases[cid] || cid;
    const where = m.domains.filter(d => d.characters.includes(cid)).map(d => `${d.name} (${d.series[0].title})`);
    (charIndex[gid] ||= { name: c.name, real: c.real, where: [] }).where.push(`${m.title}: ${where.join('; ') || 'landmark/adegan'}`);
  }
}
let md = `# Daftar Gambar Battleworld Atlas\n\nTaruh screenshot komik di folder \`public/images/…\` dengan nama file persis seperti tabel ini (boleh .jpg/.png/.webp). Untuk lebih dari satu gambar, tambahkan akhiran \`-2\`, \`-3\`, dst. Lalu jalankan:\n\n\`\`\`bash\nnpm run images\n\`\`\`\n\nPerintah itu memperbarui \`public/data/images.json\` (dibaca aplikasi) dan checklist ini. Rekomendasi ukuran: potret 600×720, domain/adegan lebar 1200 px, kompres ke < 300 KB.\n\nTerisi: **${files.length}** file.\n`;
md += `\n## Karakter (${Object.keys(charIndex).length})\n\n${head}\n` + Object.entries(charIndex).sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([id, c]) => row(`characters/${id}`, `Potret **${c.name}** (${c.real}). Muncul di ${c.where.join(' · ')}`)).join('\n') + '\n';
for (const m of maps) {
  md += `\n## Domain — ${m.title}\n\n${head}\n` + m.domains.map(d => row(`domains/${d.id}`, `Panorama/suasana **${d.name}** — dari ${d.series.map(s => s.title).join(', ')}${d.wiki ? ` · [wiki](https://marvel.fandom.com/wiki/${encodeURI(d.wiki).replace(/\(/g, '%28').replace(/\)/g, '%29')})` : ''}`)).join('\n') + '\n';
  md += `\n## Landmark — ${m.title}\n\n${head}\n` + (m.landmarks || []).map(l => row(`landmarks/${l.id}`, `**${l.name}** — ${l.desc.split('.')[0]}.`)).join('\n') + '\n';
  md += `\n## Adegan — ${m.title}\n\n${head}\n`;
  for (const e of m.events) (scenes[m.id][e.id] || []).forEach((s, i) => { md += row(`scenes/${e.id}-${i + 1}`, `Isu #${e.issue} “${e.title}”: ${s.need.id}`).replace(`scenes/${e.id}-${i + 1}.jpg`, `scenes/${e.id}-${i + 1}.jpg`) + '\n'; });
}
writeFileSync('DAFTAR-GAMBAR.md', md);
console.log(`images.json: ${files.length} file · DAFTAR-GAMBAR.md diperbarui`);
