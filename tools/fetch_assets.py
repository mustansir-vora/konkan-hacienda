#!/usr/bin/env python3
"""Download CC0 assets from Poly Haven (api.polyhaven.com) into assets/.
Usage: python3 tools/fetch_assets.py            (downloads everything listed below)
All Poly Haven assets are CC0 (public domain)."""
import json, os, sys, urllib.request, concurrent.futures as cf
UA = {"User-Agent": "KonkanHaciendaViz/1.0"}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def get(url, binary=False):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                d = r.read(); return d if binary else json.loads(d)
        except Exception as e:
            err = e
    raise err
def save(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0: return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "wb").write(get(url, True))

# id -> resolution
TEXTURES = json.load(open(os.path.join(ROOT, "tools", "textures.json")))
MODELS = json.load(open(os.path.join(ROOT, "tools", "models.json")))
HDRIS = json.load(open(os.path.join(ROOT, "tools", "hdris.json")))

def tex(item):
    tid, res = item
    f = get(f"https://api.polyhaven.com/files/{tid}")
    for key, suffix in (("Diffuse", "diff"), ("nor_gl", "nor"), ("arm", "arm")):
        if key in f and res in f[key]:
            e = f[key][res].get("jpg")
            if e: save(e["url"], f"{ROOT}/assets/textures/{tid}/{suffix}.jpg")
    return tid
def model(item):
    mid, res = item
    f = get(f"https://api.polyhaven.com/files/{mid}")
    g = f["gltf"][res]["gltf"]
    base = f"{ROOT}/assets/models/{mid}"
    save(g["url"], f"{base}/{mid}.gltf")
    for rel, inc in g["include"].items():
        save(inc["url"], f"{base}/{rel}")
    return mid
def hdri(item):
    hid, res = item
    f = get(f"https://api.polyhaven.com/files/{hid}")
    save(f["hdri"][res]["hdr"]["url"], f"{ROOT}/assets/hdri/{hid}.hdr")
    return hid
with cf.ThreadPoolExecutor(8) as ex:
    jobs = [ex.submit(tex, t) for t in TEXTURES.items()] + [ex.submit(model, m) for m in MODELS.items()] + [ex.submit(hdri, h) for h in HDRIS.items()]
    for j in cf.as_completed(jobs):
        try: print("ok", j.result(), flush=True)
        except Exception as e: print("FAIL", e, flush=True)
