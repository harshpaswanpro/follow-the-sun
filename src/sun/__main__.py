import json

from . import model

cfg = model.load()
rows = model.table(cfg)
w = max(len(r["name"]) for r in rows)
print(f"{'rule'.ljust(w)}   kg/yr   short   starts   hours   grid%   Rs/kg")
for r in rows:
    print(f"{r['name'].ljust(w)}  {r['kg']:7.0f}  {r['short']:6.0f}  {r['starts']:6.0f}"
          f"  {r['hours']:6.0f}  {r['gridShare']*100:5.1f}  {r['perKg']:7.1f}")
b = model.best(cfg)
print(f"\ncheapest: {b['name']} at Rs {b['perKg']:.1f} a kilogram\n")
gains = {}
print(f"{'rule'.ljust(w)}   Rs/kg now   with a better electrode   saved")
for r in rows:
    g = model.average(r["rule"], cfg, gain=cfg["gain"])
    gains[r["rule"]] = g
    print(f"{r['name'].ljust(w)}  {r['perKg']:10.1f}  {g['perKg']:23.1f}  {r['perKg']-g['perKg']:6.1f}")
(model.ROOT / "web" / "data.json").write_text(json.dumps({
    "cfg": cfg, "rows": rows, "gains": gains, "gain": cfg["gain"],
    "curve": model.curve(cfg),
    "clear": model.day_shape(cfg, 40, 1.0), "cloudy": model.day_shape(cfg, 200, .45),
}, indent=1))
