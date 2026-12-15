// Decides which customisation layers are relevant to the room the visitor is standing in.
// `room` is a house room object ({ id, group, zone, floor, deck }) or null when outdoors.

// Furniture & decor sub-sections -> the room / deck ids they belong to ('outdoors' = shown when outside)
const SUB_ROOMS = {
  'Main family hall': ['hall'], 'Dining room': ['hall'], 'Aquarium & bar': ['hall'], 'Kitchen passage': ['hall'],
  'Guest sitting / TV room': ['tvroom'], 'Entrance & foyer': ['foyer'], 'Powder bathroom': ['powder'], 'Guest bathroom': ['guestbath'],
  'Internal passage & stair hall': ['passage'], 'Entrance porch': ['porch'], 'TV-room deck': ['deck_tv'],
  'Cold kitchen': ['kitchen'], 'Hot kitchen (service)': ['hotk'], 'External passage': ['extpass'],
  'Hall deck & poolside': ['deck_hall'], 'Pool & hall deck': ['deck_hall', 'outdoors'],
  'Master bedroom, sitting & study': ['master'], 'Master dressing': ['dress'], 'Master bathroom': ['mbath'], 'Master terrace': ['terrace'],
  "Arya's bedroom": ['arya'], "Arya's walk-in wardrobe": ['wardrobe'], "Arya's bathroom": ['abath'],
  "Arya's balcony (north-west)": ['abalcony'], "Arya's balcony (east, off the wardrobe)": ['abalcony2'],
  'Landing & internal passage': ['fpass'], Utility: ['utility'],
};

// Joinery layers -> room ids
const JOINERY_ROOMS = {
  'joinery.foyer': ['foyer'], 'joinery.tv': ['tvroom'], 'joinery.hall': ['hall'], 'joinery.dining': ['hall'], 'joinery.bar': ['hall'],
  'joinery.coldk': ['kitchen'], 'joinery.hotk': ['hotk'], 'joinery.guestbath': ['guestbath'], 'joinery.powder': ['powder'],
  'joinery.master': ['master', 'dress'], 'joinery.arya': ['arya'], 'joinery.wardrobe': ['wardrobe'], 'joinery.abath': ['abath'],
};

// Whole-house layers shown with the staircase rooms
const STAIR_ROOMS = ['passage', 'fpass'];
// Exterior layers that also matter on a deck / balcony / porch
const DECK_EXTRAS = ['rail'];

const slotsOf = (def) => { const s = new Set(); for (const o of def.options) for (const x of o.set || []) s.add(x.slot); return s; };

/** Does this layer belong to the given room (null = outdoors)? */
export function layerAppliesTo(def, room) {
  const outdoors = !room;
  if (def.group === 'Furniture & decor') {
    const ids = SUB_ROOMS[def.sub];
    if (!ids) return false;
    return outdoors ? ids.includes('outdoors') : ids.includes(room.id);
  }
  if (def.group === 'Exterior & outdoors') {
    if (outdoors) return true;
    if (def.id === 'stair') return STAIR_ROOMS.includes(room.id);
    return !!room.deck && DECK_EXTRAS.includes(def.id);
  }
  if (outdoors) return false;
  if (JOINERY_ROOMS[def.id]) return JOINERY_ROOMS[def.id].includes(room.id);
  if (def.id === 'ceil.deck') return !!room.deck;
  if (def.id === 'deck.gf') return !!room.deck && room.floor === 0;
  if (def.id === 'deck.ff') return !!room.deck && room.floor === 1;
  if (room.deck) return false;
  const slots = slotsOf(def);
  return slots.has(`floor.${room.group}`) || slots.has(`wall.${room.id}`) || slots.has(`ceil.${room.zone}`) || slots.has(`tile.${room.id}`);
}
