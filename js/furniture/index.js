// Furniture & decor layer modules (one file per area). Each registers layers; builders run lazily when an option is shown.
// A failing module must never take the whole walkthrough down, so each is loaded and registered independently.
const MODULES = [
  ['./hall.js', 'registerHall'],          // main hall, dining, aquarium & bar
  ['./gfeast.js', 'registerGfEast'],      // TV room, foyer, powder, guest bath, passage/stair gallery, porch & decks
  ['./gfwest.js', 'registerGfWest'],      // cold kitchen, hot kitchen/service, external passage, hall deck + pool deck
  ['./master.js', 'registerMaster'],      // master bedroom/sitting/study, dressing, master bath, terrace
  ['./arya.js', 'registerArya'],          // Arya's bedroom, wardrobe, bath, balconies, FF landing/passage, utility
];
const loaded = await Promise.allSettled(MODULES.map(([path]) => import(path)));
loaded.forEach((r, i) => {
  const [path, fn] = MODULES[i];
  if (r.status !== 'fulfilled') { console.error(`furniture module ${path} failed to load`, r.reason); return; }
  try { if (typeof r.value[fn] === 'function') r.value[fn](); else console.warn(`furniture module ${path} has no ${fn}()`); } catch (e) { console.error(`furniture module ${path} failed to register`, e); }
});
