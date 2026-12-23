# Battleworld Atlas

Peta interaktif ala Google Maps untuk **Battleworld** — Secret Wars (2015) dan Secret Wars (1984).
Situs 100% statis (HTML/CSS/JS + Leaflet), siap dipublish ke **Cloudflare Pages**.

## Fitur
- **3 peta**: Battleworld 2015 (Doom, 41 domain bernomor sesuai peta Secret Wars #2), Battleworld 1984 (Beyonder), dan Battleworld MCU (spoiler Avengers: Doomsday).
- **Mode globe 3D**: zoom out terus di peta datar (atau tekan tombol globe) → planet bisa diputar; zoom in di globe → kembali ke peta datar. Bisa dimatikan di tombol Lapisan.
- **Gaya peta**: Komik (bawaan), Satelit, Atlas Kuno, Doom, plus **gaya dari gambar** (unggah gambar sendiri, atau daftarkan di `public/data/styles.json`). Prompt AI ada di `docs/ai-map-style-prompts.md`.
- **Dua bahasa**: Indonesia (`/`) dan English (`/en/`), masing-masing halaman SEO sendiri (hreflang, Open Graph, JSON-LD, sitemap).
- **Glosarium**: karakter (gambar + lore + kemunculan), lore & istilah, dan daftar semua slot gambar.
- **Adegan komik per event**: caption cerita + slot screenshot di panel event/domain/landmark.
- **Klik wilayah** → panel detail: penguasa/Baron, seri tie-in & kreator, karakter, deskripsi art, landmark, event, referensi (Marvel Fandom).
- **Pencarian** domain/karakter/landmark/event (tekan `/`).
- **Filter kategori** (Mutan, Spider-Verse, Zona Bahaya, dll).
- **Panel cerita isu #1–#9** + tombol Putar untuk tur otomatis.
- **Urai wilayah**: slider yang memisahkan potongan dunia (gaya Komik).
- **Petunjuk arah** antar domain (Dijkstra di atas peta ketetanggaan) dengan mode Jalan kaki / Devil Dinosaur / Quinjet / Petir Thor.
- **Tambah sendiri**: penanda, galeri gambar (via URL), dan catatan per domain/landmark/karakter — tersimpan di `localStorage`, bisa ekspor/impor JSON.
- Link langsung per wilayah (`#bw2015/arcadia`), responsif di HP (panel jadi bottom-sheet).

## Jalankan lokal
```bash
npm install          # sekali saja (Leaflet + d3-delaunay untuk generator)
npm run build        # salin Leaflet + generate geometri + manifest gambar + halaman bahasa
npm run dev          # buka http://localhost:8788
```

## Publish ke Cloudflare Pages
**Opsi A — lewat Git (disarankan):** push repo ke GitHub/GitLab → Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git.
- Build command: *(kosongkan)* — file di `public/` sudah jadi.
- Build output directory: `public`

**Opsi B — upload langsung:**
```bash
npx wrangler login
npm run deploy       # = wrangler pages deploy public --project-name battleworld-map
```
Atau drag-and-drop folder `public/` di Dashboard → Pages → Upload assets.

## Menambah / mengubah konten
Semua konten ada di `public/data/bw2015.json` dan `public/data/bw1984.json`:
- `domains[]` — `seed` adalah titik pusat wilayah `[x, y]` (0–1000, y ke atas = utara), `w` = bobot ukuran, `zone` = `north`/`south`/`shield`, `island: true` untuk pulau.
- `landmarks[]`, `events[]` (per isu), `characters{}`.
- Tandai detail yang belum pasti dengan `"verify": true` (muncul badge ⚠).

Setelah mengubah `seed`/`w`/`zone`, jalankan ulang `npm run build:map` untuk menghasilkan `*.geo.json`.

## Menambah gambar (screenshot komik)
Karakter, domain, landmark, dan adegan **tidak** memakai gambar buatan. Setiap tempat gambar adalah *slot* yang kamu isi sendiri:

```
public/images/characters/<id>.jpg     public/images/domains/<id>.jpg
public/images/landmarks/<id>.jpg      public/images/scenes/<event>-<n>.jpg   (mis. sw9-1.jpg)
```

Daftar lengkap (nama file + gambar apa yang perlu dicari) ada di **`DAFTAR-GAMBAR.md`** dan di aplikasi (menu → Daftar gambar).
Setelah menaruh file, jalankan `npm run images` lalu deploy ulang. Gambar tambahan: akhiran `-2`, `-3`, ….

## Domain sendiri / SEO
URL situs diset di `tools/build-pages.mjs` (default `https://battleworld-map.pages.dev`). Untuk domain lain:
```bash
SITE_URL=https://domainmu.com npm run pages
```
Teks UI ada di `public/js/i18n.js`; terjemahan konten peta di `public/data/i18n/en.json`; halaman dibuat dari `tools/page.template.html`.

## Catatan hak cipta
Proyek penggemar non-komersial. Marvel, Secret Wars, Battleworld dan seluruh karakter adalah milik Marvel.
Bentuk peta adalah interpretasi, bukan peta resmi. Halaman/screenshot komik **tidak** disertakan di repo ini — isi slot gambar dengan screenshot milikmu sendiri dan pastikan penggunaannya wajar (fair use, resolusi kecil, beri kredit).
