// Tata letak domain mengikuti peta bernomor Secret Wars (2015) #2.
// Titik diukur kasar pada peta elips itu ([x, y, radius] dalam piksel), lalu diubah ke koordinat dunia
// silinder 1000 × 1000. Bentuk akhirnya digambar ulang secara prosedural oleh generate-map.mjs.
const RAW = {
  greenland: [[640, 188, 18], [690, 184, 26], [740, 184, 28], [790, 180, 30], [840, 176, 28], [900, 176, 26], [950, 180, 24], [1000, 188, 18]],
  dystopia: [[872, 200, 14], [889, 216, 10]],
  apocalypse: [[525, 320, 38], [520, 280, 28], [530, 365, 34], [565, 422, 26], [1143, 325, 24], [1135, 272, 20], [1140, 380, 24], [1132, 432, 18]],
  egyptia: [[586, 266, 18]], technopolis: [[573, 312, 9], [584, 343, 16]],
  'valley-doom': [[600, 303, 26], [607, 335, 9]], 'spider-island': [[635, 256, 10]],
  regency: [[632, 326, 21]], kingjames: [[663, 296, 18], [636, 284, 9], [683, 284, 12]],
  kunlun: [[664, 335, 14]], utopolis: [[720, 303, 31], [705, 274, 20], [738, 280, 22], [710, 328, 20]],
  weirdworld: [[710, 373, 23], [690, 388, 14], [740, 360, 14], [717, 398, 12]],
  arachnia: [[744, 401, 16]], 'new-mars': [[774, 392, 19]],
  doomgard: [[770, 290, 14], [779, 306, 12], [766, 270, 10]], 'higher-avalon': [[772, 338, 20]],
  marville: [[730, 425, 14]], agamotto: [[793, 279, 13]],
  doomstadt: [[835, 318, 28], [812, 296, 14], [830, 278, 14], [855, 346, 15]],
  manhattan: [[803, 324, 16]], city: [[814, 360, 21], [832, 360, 14]],
  warzone: [[855, 397, 23], [899, 402, 14], [808, 402, 18], [860, 425, 12]],
  newquack: [[761, 424, 12], [748, 424, 7]], 'far-east': [[779, 441, 13]],
  'valley-flame': [[809, 450, 20], [835, 448, 20], [875, 456, 14], [909, 452, 14], [934, 424, 12], [775, 460, 9]],
  'hydra-empire': [[889, 429, 17]], 'hala-field': [[916, 425, 15]],
  'nueva-2099': [[974, 343, 26], [959, 323, 21], [969, 386, 15], [998, 358, 16]],
  'monarchy-m': [[912, 318, 20], [889, 337, 9]],
  sentinel: [[989, 281, 25], [969, 284, 19], [1013, 302, 12]],
  wastelands: [[1063, 358, 36], [1038, 397, 21], [1093, 323, 20], [1035, 324, 17], [1093, 397, 19]],
  mutopia: [[1053, 283, 23], [1073, 264, 13], [1035, 300, 12]], westchester: [[1101, 292, 11]],
  killville: [[932, 283, 15]], arcadia: [[988, 450, 14]], 'bar-sinister': [[989, 406, 17]],
  limbo: [[601, 458, 17], [650, 454, 15], [695, 455, 12], [570, 462, 14], [1058, 445, 25], [1023, 435, 16], [1093, 452, 18]],
  deadlands: [[637, 504, 20], [600, 498, 14], [993, 503, 27], [1040, 495, 20], [950, 520, 14]],
  perfection: [[710, 504, 27], [755, 497, 15], [672, 500, 13]],
  'new-xandar': [[845, 497, 26], [809, 489, 19], [909, 492, 17]]
};
const CX = 827, CY = 342, A = 336, B = 208, K = 320 / B;
export const PERIOD = 1000;
export const ISLANDS = ['arcadia', 'spider-island'];
export const SHIELD = { y: 303, amp: 5, half: 7 };
export const LAYOUT = Object.fromEntries(Object.entries(RAW).map(([id, list]) => [id, list.map(([x, y, r]) => {
  const f = Math.sqrt(Math.max(0.25, 1 - ((y - CY) / B) ** 2));
  return { x: 500 + (x - CX) / (A * f) * 500, y: 500 - (y - CY) * K, r: r * 1.5, sx: f };
})]));
export const LANDMARKS = { sun: [45, 800], knowhere: [955, 800] };
// Tempat di dalam tiap domain (nama dari Marvel Database). Yang pertama = tempat utama. Posisi rekaan.
export const PLACES = {
  greenland: ['Mud Kingdom', 'Gamma Lake', 'Fang Mountain', 'Port Banner', 'Sea of Monsters', 'She-Hulk Shores', 'Badlands', 'Barrens of the Tribal Hulks'],
  dystopia: ['Castle of Green', 'The Wastes'],
  apocalypse: ['New Cairo', 'Savage Land Sanctuary', 'Human Compound', 'The Bio-Labs', 'Heaven Nightclub', 'Flatscan Ghetto', 'San Francisco'],
  egyptia: ['Zenn-La', 'River Nile'], technopolis: ['Stark Tower', 'Arno-Ware Tower', 'Hall of Armor', 'Fisk Industries'],
  'valley-doom': ['Timely', 'Roxxon Dam', 'Roxxon Silver Mines', 'Savage Mountain', 'Kirby River', 'Attilan by the Sea'],
  utopolis: ['Squadron Citadel', 'Supremia Province', 'Shadow Province', 'Europix', 'Project 42', 'Lost Lands'],
  marville: ['Downtown Marville', "Avengers' Clubhouse", 'X-Tree Mansion'],
  doomgard: ["Valhalla's Mead Hall"], doomstadt: ['Norseheim'],
  manhattan: ['New Attilan', 'Baxter Building', 'Monster Metropolis', 'Avengers Mansion'],
  city: ['Forest Hills', 'Yinsen City', 'Mondo City', 'Holy Wood'],
  warzone: ['The Iron', 'The Blue', 'The Divide', 'Resilient Alpha', 'Liberation', 'Steeltown'],
  'far-east': ['Port Song', 'Shanghai', 'Singapore'], 'valley-flame': ['Amazon Village', 'Pygmy Village'],
  'hydra-empire': ['Hydra Tower', 'Temple of Hydra'], 'hala-field': ['Hala Base'],
  'nueva-2099': ['Nueva York', 'Alchemax Tower', 'New Atlantis', 'Latverian Cuisine'],
  'monarchy-m': ['Castle Magnus', 'Genosha', 'Atlantis', "Josie's Bar"],
  sentinel: ['United Doomstates of America', 'Doom Cathedral', 'Centrum', 'Coney Island', 'Internment Camp 1432'],
  mutopia: ['Atom Institute', 'Xavier Institute', 'District X'],
  killville: ['Assassins Guild HQ', 'Jungle World Casino', 'Griffith Park', 'Dark Domain of Mordo'],
  arcadia: ['Plaza of Arcadia', "Bishop's Lighthouse", 'Hall of Justice'],
  deadlands: ['Undead Encampment'], 'new-xandar': ['Nova Corps HQ Ruins', 'Magus City', 'Mount Terizi']
};
