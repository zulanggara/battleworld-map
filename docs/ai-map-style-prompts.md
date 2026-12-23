# Prompt AI untuk Gaya Peta Battleworld

Gambar hasil AI dipakai sebagai **gaya peta** (lapisan dasar) — bukan gambar karakter. Batas wilayah, nama, dan penanda tetap digambar aplikasi di atasnya, jadi gambar harus **cocok dengan layout peta**.

## Alur kerja (disarankan: img2img / ControlNet)

1. Buka aplikasi → menu → **Unduh template layout peta (PNG)**. Kamu dapat gambar 2048×2048 berisi bentuk tiap domain + namanya, untuk peta yang sedang aktif (2015, 1984, atau MCU). Template memuat **satu putaran penuh dunia**: tepi kiri bertemu tepi kanan.
   > Template lama (sebelum pembaruan 41 domain) sudah tidak cocok; unduh ulang.
2. Masukkan template itu sebagai gambar acuan:
   - **Midjourney**: `--sref` tidak cukup akurat; pakai *Editor → Retexture* dengan template sebagai gambar, lalu tempel prompt di bawah.
   - **Stable Diffusion / SDXL / Flux**: img2img (*denoise* 0.45–0.6) **atau** ControlNet *Canny/Lineart* dari template (weight 0.8–1.0).
   - **DALL·E / GPT-Image / Gemini / Ideogram**: unggah template, minta “*restyle this map, keep every border and coastline exactly where it is*”.
3. Hasil harus **persegi 1:1**, minimal 2048×2048, **tanpa teks/label** (nama ditambahkan aplikasi). Aplikasi mengulang gambar ke samping dan membaurkan 6% tepi kanan supaya sambungannya halus.
4. Pasang sebagai gaya:
   - **Cepat (hanya di browsermu)**: Lapisan → **+ Gambar…** → pilih file.
   - **Permanen untuk semua pengunjung**: taruh file di `public/styles/`, lalu tambahkan entri ke `public/data/styles.json`:

```json
[
  { "id": "ribic-2015", "name": { "id": "Lukisan Ribić", "en": "Ribić Painting" },
    "image": "/styles/ribic-2015.jpg", "ocean": "#1b3a4a", "light": true, "dark": false }
]
```

`ocean` = warna laut di luar gambar (juga dipakai globe). `light: true` = label & garis putih (untuk gambar gelap/ramai); `dark: true` = UI mode gelap.

> Catatan: satu file gambar berlaku untuk satu peta. Jika ingin gaya untuk 2015 dan 1984, buat dua entri (mis. `ribic-2015`, `ribic-1984`) dan pilih sesuai peta aktif.

---

## Bagian tetap (tambahkan ke setiap prompt)

```
top-down orthographic fantasy world map, square 1:1 composition, horizontally seamless and tileable (left edge continues into right edge), keep the exact layout, borders and coastlines of the reference image, no text, no labels, no letters, no compass rose, no frame, no characters, no people, high detail, 4k
```

Negative prompt (SD/Flux): `text, letters, watermark, signature, logo, people, faces, characters, perspective view, horizon, border frame, blurry, low detail`

---

## Battleworld 2015 — Pilihan gaya

### 1. Lukisan klasik ala fresko (Esad Ribić-inspired)
```
painted fantasy atlas in the style of a classical European oil painting and religious fresco, warm golden light, emerald and bronze palette, gothic city in the center with tall towers, patchwork kingdoms each with a distinct landscape: a long glowing gamma-green land stretching across the far north, a vast ochre tyrant's desert empire at the left and right edges, dusty wastelands on the east, neon future megacity in the east-center, misty purple sword-and-sorcery wilds west of center, war-torn plains in the center-south, a red demonic hellscape above the wall, a giant stone wall crossing the whole south, rotting grey-green dead lands and cold metallic machine lands beyond the wall
```

### 2. Satelit sinematik realistis
```
photorealistic satellite imagery of an impossible patchwork planet, each region a different biome stitched together with sharp seams: temperate forest, snowy mountains, desert, toxic green radioactive jungle, dense megacity, wild-west canyon, volcanic red wasteland, tropical island, a colossal 50 km wide stone wall running east-west across the south, beyond it a dead grey zombie wasteland and a chrome robotic city, natural lighting, NASA Blue Marble style
```

### 3. Peta perang Doom (gelap, hijau zamrud)
```
dark military strategic war-room map, black and deep green, glowing emerald holographic lines, cold metallic texture, faint hex grid, region fills in muted desaturated tones, the southern wall glowing as a bright line of light, ominous, minimal, sci-fi tactical display
```

### 4. Atlas perkamen abad pertengahan
```
antique hand-drawn parchment map, sepia ink, watercolor washes, illustrated mountains, trees and tiny castles drawn as icons, sea serpents and wave hatching in the ocean, aged paper texture, coffee stains, 17th century cartography style
```

### 5. Komik pop (halftone)
```
comic book style map, bold black ink outlines, flat saturated colors, Ben-Day halftone dots, Kirby-crackle energy along the borders, retro 1980s Marvel comic printing look, slightly misregistered colors
```

### 6. Diorama 3D low-poly
```
isometric-looking top-down low-poly 3D diorama of a patchwork continent, soft clay render, tiny buildings and trees, tilt-shift miniature effect, soft ambient occlusion, pastel ocean
```

---

## Battleworld 1984 — Pilihan gaya

### 1. Planet alien kosmik (Kirby-inspired)
```
alien patchwork planet surface seen from orbit, fragments of different worlds fused together: a 1980s american suburb block, alien crystal forests, an orange desert with floating rocks, a huge mountain range, a scorched crater, a giant cosmic machine with purple energy, vivid 1980s comic colors, cosmic purple and orange sky reflected in the water
```

### 2. Peta taktis 80-an (layar CRT)
```
retro 1980s computer tactical map on a green CRT monitor, vector lines, scanlines, glowing phosphor, simple terrain shading, wireframe mountains
```

### 3. Lukisan pulp sci-fi
```
1970s pulp science fiction paperback cover painting of an alien continent from above, airbrushed, rich saturated colors, dramatic lighting, Chris Foss and Roger Dean inspired landscapes
```

---

## Tips

- Jika batas wilayah bergeser, naikkan kekuatan ControlNet atau turunkan *denoise*.
- Biarkan laut di tepi gambar polos — tepinya akan dipudarkan saat dipakai di globe.
- Kompres ke JPEG kualitas 80–85 (target < 1,5 MB) supaya cepat dimuat.
- Hindari meniru langsung panel/sampul komik tertentu; gunakan gaya umum saja.
