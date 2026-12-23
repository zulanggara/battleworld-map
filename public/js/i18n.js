/* Kamus teks antarmuka. Bahasa ditentukan dari path: "/" = Indonesia, "/en/" = English. */
(function () {
  'use strict';
  const LANGS = { id: { label: 'Bahasa Indonesia', short: 'ID', path: '/' }, en: { label: 'English', short: 'EN', path: '/en/' } };
  const T = {
    id: {
      search: 'Cari domain, karakter, landmark…', menu: 'Menu', route: 'Rute antar domain', layers: 'Lapisan', mapStyle: 'Gaya peta', layerTitle: 'Lapisan',
      lyLabels: 'Nama domain', lyLandmarks: 'Landmark', lyEvents: 'Event cerita', lyPins: 'Penanda saya', lyGrid: 'Grid koordinat', autoGlobe: 'Globe otomatis saat zoom out',
      addStyle: '+ Gaya dari gambar…', addStyleShort: 'Gambar…', styleSatellite: 'Satelit', stylePolitical: 'Komik', styleAtlas: 'Atlas Kuno', styleDoom: 'Doom', removeStyle: 'Hapus gaya ini',
      addPin: 'Tambah penanda', viewAll: 'Lihat seluruh Battleworld', zoomIn: 'Perbesar', zoomOut: 'Perkecil', globe: 'Mode globe', flat: 'Peta datar',
      playStory: 'Putar alur cerita', all: 'Semua', issue: 'Isu', editHint: 'Klik di peta untuk menaruh penanda', cancel: 'Batal',
      chooseMap: 'Pilih Peta', language: 'Bahasa', saved: 'Tempat tersimpan', pins: 'Penanda saya', story: 'Alur cerita (per isu)', glossary: 'Glosarium: karakter, gambar & lore',
      imageList: 'Daftar gambar', exportData: 'Ekspor data saya (JSON)', importData: 'Impor data saya (JSON)', sources: 'Sumber & kredit', help: 'Cara pakai', layoutTpl: 'Unduh template layout peta (PNG)',
      footer: 'Proyek penggemar non-komersial. Marvel, Secret Wars, Battleworld dan semua karakter adalah milik Marvel. Peta adalah interpretasi, bukan peta resmi.',
      ruler: 'Penguasa / Baron', area: 'Luas (skala fiktif)', borders: 'Berbatasan dengan', island: 'Pulau', separatedBySea: 'Terpisah oleh laut',
      places: 'Tempat di dalamnya', placeKind: 'Tempat', officialNo: "Domain No. {0} di peta resmi", findWiki: 'Cari di wiki', noStory: 'Belum ada alur cerita untuk peta ini', spoilerQ: 'Peta MCU memperlihatkan wilayah dan tokoh dari filmnya.', spoilerT: 'Spoiler Avengers: Doomsday', openMap: 'Buka peta', back: 'Kembali', close: 'Tutup', play: 'Putar', pause: 'Jeda', spread: 'Urai wilayah', themes: 'Sorot tema', indexTitle: 'Daftar wilayah', regions: '{0} wilayah', regionsOf: '{0} dari {1}', searchShort: 'Cari', storyTitle: 'Alur cerita', wikiBtn: 'Buka di wiki', comics: 'Komik', theme: 'Tema', pickTo: 'Klik wilayah di peta, atau pilih di sini', noNeighbors: 'Pulau, tidak berbatasan darat.', about: 'Tentang', characters: 'Karakter', artDesc: 'Deskripsi art', landmarks: 'Landmark', happenedHere: 'Terjadi di sini', scenes: 'Adegan komik', refs: 'Referensi',
      rRoute: 'Rute', rSave: 'Simpan', rSaved: 'Tersimpan', rZoom: 'Perbesar', rShare: 'Bagikan', rDomain: 'Domain', landmark: 'Landmark', landmarkIn: 'Landmark di {0}', landmarkBW: 'Landmark Battleworld',
      relatedChars: 'Karakter terkait', location: 'Lokasi', outside: 'Di luar Battleworld (sebelum dunia ini ada)', allIssues: 'Semua isu', roleIn: 'Peran di {0}', appearsIn: 'Muncul di', lore: 'Lore',
      myGallery: 'Galeri & catatan saya', galleryHint: 'Tambahkan link gambar tambahan. Tersimpan hanya di browser ini.', add: 'Tambah', myNotes: 'Catatan saya', notesPh: 'Tulis catatan, teori, atau nomor halaman komik…',
      verify: 'Perlu verifikasi', verifyTip: 'Detail ini ditulis dari pengetahuan umum dan belum dicek silang ke sumber.',
      searchFandom: 'Cari "{0}" di Marvel Fandom', noResult: 'Tidak ditemukan', domainKind: 'Domain', charKind: 'Karakter', eventKind: 'Event cerita', pinKind: 'Penanda saya', termKind: 'Istilah',
      newPin: 'Penanda baru', pinName: 'Nama tempat / adegan', pinDesc: 'Deskripsi (mis. kejadian di Secret Wars #5)', pinImg: 'Link gambar (opsional)', savePin: 'Simpan penanda', pinSaved: 'Penanda disimpan',
      editPin: 'Ubah penanda', edit: 'Ubah', del: 'Hapus', save: 'Simpan', noDesc: 'Tanpa deskripsi.', coords: 'Koordinat', myPin: 'Penanda saya', delPinQ: 'Hapus penanda ini?', pinDeleted: 'Penanda dihapus',
      directions: 'Petunjuk arah Battleworld', from: 'Dari', to: 'Ke', findRoute: 'Cari rute', swap: 'Tukar', youAreThere: 'Kamu sudah di sana. Pilih wilayah lain.',
      noLand: 'Tidak ada rute darat.', islandHint: '{0} adalah pulau — gunakan Quinjet atau petir Thor dari domain pesisir terdekat.', via: 'melewati {0} domain',
      shieldWarn: 'Rute menembus <b>The Shield</b>. Butuh izin Thor Corps — atau nyali besar.', danger: 'Zona berbahaya: {0}', depart: 'Berangkat', arrive: 'Tiba di tujuan', pass: 'Lewati wilayah',
      mWalk: 'Jalan kaki', mDino: 'Devil Dinosaur', mJet: 'Quinjet', mThor: 'Petir Thor', instant: 'sekejap', minutes: '{0} menit', hours: '{0} jam', days: '{0} hari',
      savedTitle: 'Tempat tersimpan', savedEmpty: 'Belum ada. Tekan Simpan di berkas wilayah.', pinsTitle: 'Penanda saya', pinsHint: 'Tekan tombol bendera lalu klik peta untuk menambah. Data tersimpan di browser ini; gunakan Ekspor untuk backup.',
      exported: 'Data diekspor', imported: 'Data diimpor', badFile: 'File tidak valid', linkCopied: 'Link disalin ke clipboard', addedToSaved: 'Disimpan', removedFromSaved: 'Dihapus dari tersimpan',
      imgAdded: 'Gambar ditambahkan', urlHttp: 'Link harus diawali http(s)://', aboutMap: 'Tentang peta ini', comicCredit: 'Kredit komik', refSources: 'Sumber referensi', notes: 'Catatan',
      sourcesNote: 'Tata letak 2015 mengikuti peta bernomor di Secret Wars #2, digambar ulang secara prosedural; garis batas, letak tempat di dalam domain, dan skala km adalah rekaan. Item bertanda "perlu verifikasi" ditulis dari pengetahuan umum dan sebaiknya dicek ke sumber. Gambar diambil dari folder images/ milikmu — lihat Daftar gambar.',
      howTo: 'Cara pakai', helpList: ['Klik wilayah di peta atau di daftar untuk membuka berkasnya: penguasa, karakter, adegan komik, referensi.', 'Geser Urai wilayah untuk memisahkan potongan dunia. Hanya ada di gaya Komik.', 'Zoom out terus, atau tekan tombol globe, untuk melihat planetnya. Zoom in di globe untuk kembali ke peta datar.', 'Cari apa pun di kotak pencarian. Tekan / untuk langsung mengetik.', 'Sorot tema meredupkan wilayah lain di peta.', 'Panel cerita di bawah: pilih satu isu, atau tekan Putar untuk tur otomatis.', 'Rute menghitung jarak dan waktu antarwilayah.', 'Tombol lapisan mengganti gaya peta, termasuk gaya dari gambarmu sendiri.'],
      imgMissing: 'Gambar belum ada', imgNeed: 'Butuh', imgFile: 'File',
      gTitle: 'Glosarium', gChars: 'Karakter', gImages: 'Gambar', gLore: 'Lore & istilah', gSearch: 'Cari di glosarium…', gAllMaps: 'Semua peta', gFilled: '{0} dari {1} gambar terisi', gOpen: 'Buka di peta',
      ilTitle: 'Daftar gambar', ilHint: 'Taruh screenshot komik di folder public/images/ dengan nama file berikut, lalu jalankan "npm run images" dan deploy ulang. Checklist lengkap ada di DAFTAR-GAMBAR.md.', ilCopy: 'Salin daftar',
      sGroupChar: 'Karakter', sGroupDomain: 'Domain', sGroupLandmark: 'Landmark', sGroupScene: 'Adegan',
      styleName: 'Nama gaya', styleUpload: 'Pilih gambar peta (persegi, 1:1)', styleOcean: 'Warna laut', styleDark: 'Label terang (untuk gambar gelap)', styleAdded: 'Gaya ditambahkan', styleHint: 'Gambar akan ditempel menutupi seluruh peta (persegi 1:1). Unduh template layout dari menu agar posisi wilayah cocok.',
      globeHint: 'Seret untuk memutar, scroll untuk zoom, klik wilayah'
    },
    en: {
      search: 'Search domains, characters, landmarks…', menu: 'Menu', route: 'Route between domains', layers: 'Layers', mapStyle: 'Map style', layerTitle: 'Layers',
      lyLabels: 'Domain names', lyLandmarks: 'Landmarks', lyEvents: 'Story events', lyPins: 'My pins', lyGrid: 'Coordinate grid', autoGlobe: 'Auto globe when zooming out',
      addStyle: '+ Style from image…', addStyleShort: 'Image…', styleSatellite: 'Satellite', stylePolitical: 'Comic', styleAtlas: 'Old Atlas', styleDoom: 'Doom', removeStyle: 'Remove this style',
      addPin: 'Add a pin', viewAll: 'View all of Battleworld', zoomIn: 'Zoom in', zoomOut: 'Zoom out', globe: 'Globe mode', flat: 'Flat map',
      playStory: 'Play the story', all: 'All', issue: 'Issue', editHint: 'Click the map to drop a pin', cancel: 'Cancel',
      chooseMap: 'Choose Map', language: 'Language', saved: 'Saved places', pins: 'My pins', story: 'Storyline (by issue)', glossary: 'Glossary: characters, images & lore',
      imageList: 'Image list', exportData: 'Export my data (JSON)', importData: 'Import my data (JSON)', sources: 'Sources & credits', help: 'How to use', layoutTpl: 'Download map layout template (PNG)',
      footer: 'Non-commercial fan project. Marvel, Secret Wars, Battleworld and all characters belong to Marvel. The map is an interpretation, not an official map.',
      ruler: 'Ruler / Baron', area: 'Area (fictional scale)', borders: 'Borders', island: 'Island', separatedBySea: 'Separated by sea',
      places: 'Places inside', placeKind: 'Place', officialNo: "Domain No. {0} on the official map", findWiki: 'Find on the wiki', noStory: 'No story timeline for this map yet', spoilerQ: 'The MCU map shows places and characters from the film.', spoilerT: 'Spoilers for Avengers: Doomsday', openMap: 'Open map', back: 'Go back', close: 'Close', play: 'Play', pause: 'Pause', spread: 'Pull apart', themes: 'Highlight a theme', indexTitle: 'Regions', regions: '{0} regions', regionsOf: '{0} of {1}', searchShort: 'Search', storyTitle: 'Storyline', wikiBtn: 'Open on the wiki', comics: 'Comics', theme: 'Themes', pickTo: 'Click a region on the map, or pick here', noNeighbors: 'An island with no land borders.', about: 'About', characters: 'Characters', artDesc: 'Art description', landmarks: 'Landmarks', happenedHere: 'Happened here', scenes: 'Comic scenes', refs: 'References',
      rRoute: 'Route', rSave: 'Save', rSaved: 'Saved', rZoom: 'Zoom', rShare: 'Share', rDomain: 'Domain', landmark: 'Landmark', landmarkIn: 'Landmark in {0}', landmarkBW: 'Battleworld landmark',
      relatedChars: 'Related characters', location: 'Location', outside: 'Outside Battleworld (before this world existed)', allIssues: 'All issues', roleIn: 'Role in {0}', appearsIn: 'Appears in', lore: 'Lore',
      myGallery: 'My gallery & notes', galleryHint: 'Add extra image links. Stored only in this browser.', add: 'Add', myNotes: 'My notes', notesPh: 'Write notes, theories, or comic page numbers…',
      verify: 'Needs verification', verifyTip: 'This detail was written from general knowledge and has not been cross-checked with sources.',
      searchFandom: 'Search "{0}" on Marvel Fandom', noResult: 'No results', domainKind: 'Domain', charKind: 'Character', eventKind: 'Story event', pinKind: 'My pin', termKind: 'Term',
      newPin: 'New pin', pinName: 'Place / scene name', pinDesc: 'Description (e.g. an event in Secret Wars #5)', pinImg: 'Image link (optional)', savePin: 'Save pin', pinSaved: 'Pin saved',
      editPin: 'Edit pin', edit: 'Edit', del: 'Delete', save: 'Save', noDesc: 'No description.', coords: 'Coordinates', myPin: 'My pin', delPinQ: 'Delete this pin?', pinDeleted: 'Pin deleted',
      directions: 'Battleworld directions', from: 'From', to: 'To', findRoute: 'Find route', swap: 'Swap', youAreThere: "You're already there. Pick another region.",
      noLand: 'No land route.', islandHint: '{0} is an island — take a Quinjet or Thor lightning from the nearest coastal domain.', via: 'through {0} domains',
      shieldWarn: 'This route crosses <b>the Shield</b>. You need Thor Corps clearance — or real nerve.', danger: 'Danger zones: {0}', depart: 'Depart', arrive: 'Arrive at destination', pass: 'Pass through',
      mWalk: 'Walking', mDino: 'Devil Dinosaur', mJet: 'Quinjet', mThor: 'Thor lightning', instant: 'an instant', minutes: '{0} min', hours: '{0} hr', days: '{0} days',
      savedTitle: 'Saved places', savedEmpty: 'Nothing yet. Press Save in a domain panel.', pinsTitle: 'My pins', pinsHint: 'Press the flag button, then click the map to add one. Data is stored in this browser; use Export to back up.',
      exported: 'Data exported', imported: 'Data imported', badFile: 'Invalid file', linkCopied: 'Link copied to clipboard', addedToSaved: 'Saved', removedFromSaved: 'Removed from saved',
      imgAdded: 'Image added', urlHttp: 'Link must start with http(s)://', aboutMap: 'About this map', comicCredit: 'Comic credits', refSources: 'Reference sources', notes: 'Notes',
      sourcesNote: 'The 2015 layout follows the numbered map in Secret Wars #2, redrawn procedurally; exact borders, the spots of places inside domains, and the km scale are invented. Items marked "needs verification" were written from general knowledge and should be checked against sources. Images come from your images/ folder — see the Image list.',
      howTo: 'How to use', helpList: ['Click a region on the map or in the list to open its file: ruler, characters, comic scenes, references.', 'Drag Pull apart to separate the pieces of the world. Comic style only.', 'Keep zooming out, or press the globe button, to see the planet. Zoom in on the globe to return to the flat map.', 'Search anything in the search box. Press / to start typing.', 'Highlight a theme to dim every other region.', 'Story panels at the bottom: pick an issue, or press Play for an automatic tour.', 'Route works out distance and travel time between regions.', 'The layers button changes the map style, including styles from your own images.'],
      imgMissing: 'Image not added yet', imgNeed: 'Needed', imgFile: 'File',
      gTitle: 'Glossary', gChars: 'Characters', gImages: 'Images', gLore: 'Lore & terms', gSearch: 'Search the glossary…', gAllMaps: 'All maps', gFilled: '{0} of {1} images filled', gOpen: 'Open on map',
      ilTitle: 'Image list', ilHint: 'Put comic screenshots in public/images/ with the file names below, then run "npm run images" and redeploy. The full checklist is in DAFTAR-GAMBAR.md.', ilCopy: 'Copy list',
      sGroupChar: 'Characters', sGroupDomain: 'Domains', sGroupLandmark: 'Landmarks', sGroupScene: 'Scenes',
      styleName: 'Style name', styleUpload: 'Choose a map image (square, 1:1)', styleOcean: 'Ocean color', styleDark: 'Light labels (for dark images)', styleAdded: 'Style added', styleHint: 'The image is stretched over the whole map (1:1 square). Download the layout template from the menu so regions line up.',
      globeHint: 'Drag to rotate, scroll to zoom, click a region'
    }
  };
  const lang = location.pathname.startsWith('/en') ? 'en' : 'id';
  function t(key, ...args) { let s = (T[lang] && T[lang][key]) ?? T.id[key] ?? key; if (typeof s === 'string') args.forEach((a, i) => { s = s.replace(`{${i}}`, a); }); return s; }
  window.BWi18n = { lang, LANGS, t };
})();
