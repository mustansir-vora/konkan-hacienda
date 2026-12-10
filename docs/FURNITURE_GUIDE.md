# Furniture module guide (Konkan Hacienda)

Read these first: `js/furniture/kit.js` (helpers), `js/furniture/hall.js` (a finished reference module – copy its style), `js/layers.js` (layer registry), `js/models.js` (GLB loader), `js/catalog-finishes.js` (joinery keys / palette).

## Rules
* Everything the user can swap is a **layer** (`layer(id, 'Furniture & decor', '<Room name>', '<Label>', [[optId, label, builder, swatchHex], ...])`). Layers are optional by default (adds a "None" chip + eye icon). First option = default. Give 2–4 genuinely different options per category (different assets/colours) – the user asked for "category based, different assets for different options".
* Typical categories per room: sofa/bed, chairs, tables, rugs, storage/cabinetry, curtains/blinds, wall art & mirrors, plants, lighting (pendants/sconces/downlights via `pendant`, `sconce`, `recessed`, `ceilingFan`), decor/accessories (vases, books, baskets, lamps).
* ids: `furn.<room>.<thing>`, `decor.<room>.<thing>`, `light.<room>`, `fans.<room>`. Unique across the app.
* Builders are called lazily with `ctx` and must return a `THREE.Object3D` positioned in **world coordinates** (metres, Y up). Floors: ground-floor floor top y = `F0` (0.45), ceiling `C0` (3.65); first-floor `F1` (3.9), ceiling `C1` (6.9). Always add `y: F0` / `F1` yourself.
* Plan helpers on ctx (take pixel coords read off the label grid of the crops): `ctx.A(x,y)` = ground floor, Option-1 drawing; `ctx.B(x,y)` = ground floor Option-2 drawing; `ctx.fA(x,y)` / `ctx.fB(x,y)` = first floor Option-1 / Option-2 drawings. They return world `[x,z]`. Crops with grid labels are in `/private/tmp/claude-501/s/820276642293/scratchpad/crops/` (gf_A, gf_B, ff_A, ff_B, ff2_A). Room polygons in world coordinates: `ctx.house.rooms[id].poly` / `.bbox` / `.centroid` (ids: hall kitchen hotk extpass passage tvroom foyer powder guestbath master dress mbath arya wardrobe abath fpass utility; decks: deck_hall deck_tv porch terrace abalcony abalcony2 via `ctx.house.decks`). Walls + openings (door/slider/window gaps) are in `js/plan-data.js` (`GF.walls`, `FF.walls`; `open:[{a,b,type}]`, convert with `ctx.house.px`) – keep door swings and gaps clear.
* Rotation convention: `rotation.y = a`: a=0 faces +Z, π/2 faces +X, π faces −Z. `toward(from,to)` gives the yaw so a model faces a point. GLB models from `glb(name,{pos:[x,z],y,ry,h|w,tint})` – `pos` is the base-centre; they are scaled to `h` (height) or `w` (largest footprint dimension). **Check each GLB's front direction** when you first use it (Poly Haven models vary) and correct with an offset.
* Painted cabinetry must use the layer-driven slots: `ctx.mats.slot('joinery.<key>')`, keys: foyer tv hall dining bar coldk hotk guestbath powder master arya wardrobe abath. (Colours = the designer's cupboard schedule; user can change them.) Wall/floor/ceiling finishes are already layers – do not duplicate.
* Models: `ls assets/models` (Poly Haven CC0, 1 unit = 1 m). Textures: `ls assets/textures` and `MAT.*` in kit.js. Procedural canvas textures: `proc('moroccan'|'glazed'|'jute'|'rug'|'dhurrie'|'blockprint'|'cane'|'botanical'|'pichwai'|'abstract'|'aquarium'|'leaves', args)`. Blue Moroccan tile is for **Arya's room only**.
* Lights: use `fixture/pendant/sconce/recessed` (kit) – they are tied to the layer's visibility and at most the ~12 nearest are real lights. Don't register more than ~4 fixtures per room.
* Performance: keep each option ≲ 120 meshes; reuse materials (`MAT.*` are cached); small objects don't need `castShadow` (mesh helpers already set it – set `.castShadow=false` on tiny props if you build many).
* Realism target: real-life photographic look, not toy-like. Use real textures (wood/stone/fabric), small bevels (`rbox`), correct human-scale dimensions (seat 0.45 m, table 0.75 m, counters 0.9 m, doors 2.1 m).
* Design source (authoritative): the four board images in the project root (`WhatsApp Image …`) and the deck text at `/private/tmp/claude-501/s/820276642293/scratchpad/pdf/concept/ctext.txt` (+ `pdf/furn/ftext.txt`, `pdf/renders/rtext.txt`). Where boards conflict, make each variant an option; default to the "Interior Concept Updated" deck. Rooms without a design page: complete sensibly from the plan drawing and the colour story.
* Colour story: Ivory #EDE6D8, Oat #C9BBA5, Sage #939781, Mango leaf #515C40, Laterite #994C3B, Terracotta #B56C48, Teak #795038, Brass #AE9058, Petrol #365C68, Indigo #253E70, Stone #A4AAA4, Deep olive #343D2D.

## Verify
Server is already running at http://localhost:8080 (do NOT start another). Several people work in the same Browser pane: open **your own tab** (`tabs_create`, then `navigate`), use `tabId` in every call, and `tabs_select` your tab right before screenshots. Useful console helpers once the page is loaded (`window.__app` = ctx): 
```js
__app.setCutaway(true); __app.showFloors('0'|'1'|'all');         // hide roofs/ceilings/beams, isolate a floor
const w=__app.walker; w.setMode('orbit'); w.orbit.maxPolarAngle=Math.PI; __app.camera.fov=50; __app.camera.updateProjectionMatrix();
w.orbit.target.set(x,0.6,z); __app.camera.position.set(cx,cy,cz); w.orbit.update();   // look from above/oblique
w.teleport(x,z,floor,yawDeg)  // first-person at a spot (yaw = atan2(-(tx-x),-(tz-z)) in degrees to face (tx,tz))
```
After editing a JS file the browser may serve a cached copy: `await fetch('/js/furniture/<file>.js',{cache:'reload'}); location.reload()`. Check `read_console_messages` (onlyErrors) – a builder exception logs "layer build failed". Hard-reload also clears layer state: `localStorage.clear()`.
Check placement from above and from eye level; furniture must not clip walls, block doors/stairs, or float (y). No node is available; syntax errors show in the console.
