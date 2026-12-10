# The Konkan Hacienda – interactive 3D walkthrough

Real-time, first-person 3D walkthrough of the Devgad mango-farm house (plan: WELLTHENSO "Konkan House"), built with Three.js (no build step).

* **Walk**: click the scene, `W A S D` / arrows, mouse look, `Shift` to run. Mobile: drag to look + on-screen D-pad.
* **Options** (button / `F`): *Layers* (every floor, wall colour, ceiling, tile, furniture, decor, lighting and landscape is a switchable category), *Go to* (jump to any room), *View* (time of day, exterior orbit, quality, exposure, dollhouse cut-away, mini-map `M`).
* Layer choices are remembered and can be shared with the *Share link* button.

Dimensions are approximate (traced from the layout drawing) and will be refined when the dimensioned drawings arrive.

## Layout
```
index.html  css/  js/        app (ES modules, import map → vendor/three)
js/plan-data.js              traced floor plan (px of the PDF → metres)
js/house.js                  walls, floors, openings, stairs, pool, collision
js/catalog-finishes.js       finishes layers (floors, paints, ceilings, tiles, exterior)
js/furniture/                furniture & decor layers per area
js/landscape.js              orchard, boundary wall, paths, hills
assets/                      Poly Haven CC0 textures / HDRIs / models (see tools/*.json)
tools/fetch_assets.py        re-downloads assets listed in tools/*.json
```
Textures, HDRIs and models are CC0 from [Poly Haven](https://polyhaven.com).
