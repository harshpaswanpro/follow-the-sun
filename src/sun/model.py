"""A solar field, an electrolyser, and a buyer who wants the same amount every day.

An electrolyser is most efficient at part load, costs energy and stack life every time
it is restarted cold, and is expensive enough that idle hours hurt. The sun gives a
bell curve that changes with the weather. The operating rule has to live in between.

Textbook arithmetic. Every number in config.yml is made up.
"""
import math
import random
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]


def load(path=None):
    p = Path(path) if path else ROOT / "config.yml"
    return yaml.safe_load(p.read_text())


def solar(day, hour, cfg, rng=None, clouds=None):
    """Megawatts from the array in one hour. A bell over the day, a season, some weather."""
    if hour < 6 or hour > 18:
        return 0.0
    bell = math.sin(math.pi * (hour - 6) / 12.0)
    season = 1.0 + .12 * math.sin(2 * math.pi * (day - 60) / 365.0)
    wet = 1.0 - cfg["monsoon"] if 150 <= (day % 365) <= 260 else 1.0
    sky = clouds if clouds is not None else (1.0 if rng is None else max(.12, 1 - abs(rng.gauss(0, cfg["cloud"]))))
    return cfg["mw"] * bell * season * wet * sky


def kwh_per_kg(load, cfg, fade=0.0):
    """Energy a kilogram at this load, as a share of rated. Best near bestLoad."""
    if load <= 0:
        return float("inf")
    d = load - cfg["bestLoad"]
    return (cfg["kwhKgBest"] + cfg["kwhKgSpread"] * d * d / (cfg["bestLoad"] ** 2)) * (1 + fade)


def hour_run(power_mw, cfg, fade):
    """One hour at this power. Returns kilograms made and kWh used."""
    load = min(1.0, power_mw / cfg["stackMW"])
    if load < cfg["turndown"]:
        return 0.0, 0.0, 0.0
    kwh = load * cfg["stackMW"] * 1000.0
    kg = kwh / kwh_per_kg(load, cfg, fade)
    return kg, kwh, load


def run(rule, cfg, seed=0, gain=0.0):
    rng = random.Random(seed) if seed >= 0 else None
    tank = cfg["bufferKg"] * .5
    hours = 0.0
    starts = 0
    grid = 0.0
    sun_kwh = 0.0
    short = 0.0
    made = 0.0
    on = False
    for day in range(cfg["days"]):
        sky = 1.0 if rng is None else max(.12, 1 - abs(rng.gauss(0, cfg["cloud"])))
        fade = cfg["fadePer1000"] * hours / 1000.0 - gain
        for hour in range(24):
            s = solar(day, hour, cfg, clouds=sky)
            want = 0.0
            use_grid = 0.0
            if rule == "flat":
                want = cfg["stackMW"]
                use_grid = max(0.0, want - s)
            elif rule == "never":
                want = max(cfg["stackMW"] * cfg["turndown"], min(s, cfg["stackMW"]))
                use_grid = max(0.0, want - s)
            elif rule == "sun":
                want = min(s, cfg["stackMW"])
            else:  # smart
                want = min(s, cfg["stackMW"])
                if tank < cfg["bufferKg"] * .35 and want < cfg["stackMW"] * cfg["turndown"]:
                    want = cfg["stackMW"] * cfg["bestLoad"]
                    use_grid = want
                elif tank < cfg["bufferKg"] * .55 and want < cfg["stackMW"] * cfg["bestLoad"]:
                    use_grid = cfg["stackMW"] * cfg["bestLoad"] - want
                    want = cfg["stackMW"] * cfg["bestLoad"]
            # nobody keeps filling a full tank, except the rule that never stops,
            # which holds minimum load and vents what it makes
            full = tank >= cfg["bufferKg"] - 1.0
            vent = False
            if full:
                if rule == "never":
                    want = cfg["stackMW"] * cfg["turndown"]
                    use_grid = max(0.0, want - s)
                    vent = True
                else:
                    want = 0.0
                    use_grid = 0.0
            kg, kwh, load = hour_run(want, cfg, fade)
            if kg > 0:
                if not on:
                    starts += 1
                    grid += cfg["warmKwh"]
                    hours += cfg["startWear"]
                    on = True
                hours += 1
                made += kg
                if not vent:
                    tank = min(cfg["bufferKg"], tank + kg)
                took = min(use_grid * 1000.0, kwh)
                grid += took
                sun_kwh += kwh - took
            else:
                on = False
        out = min(tank, cfg["demandKg"])
        short += cfg["demandKg"] - out
        tank -= out
    years = cfg["days"] / 365.0
    energy = sun_kwh * cfg["solarRs"] + grid * cfg["gridRs"]
    wear = cfg["stackRs"] * hours / cfg["lifeHours"]
    rupees = energy + wear + short * cfg["greyRs"]
    delivered = cfg["demandKg"] * cfg["days"] - short
    return {
        "rule": rule, "name": cfg["rules"][rule]["name"],
        "kg": made / years, "short": short / years, "starts": starts / years,
        "hours": hours / years, "grid": grid / 1000.0 / years,
        "sun": sun_kwh / 1000.0 / years, "rupees": rupees / years,
        "perKg": rupees / max(1.0, delivered),
        "gridShare": grid / max(1.0, grid + sun_kwh),
    }


def run_calm(rule, cfg, days=None, gain=0.0):
    """The same plant with clear skies every day, so the page and this file can be
    checked against each other number for number."""
    cfg = dict(cfg)
    cfg["days"] = days or 60
    return run(rule, cfg, seed=-1, gain=gain)


def average(rule, cfg, gain=0.0):
    keys = ["kg", "short", "starts", "hours", "grid", "sun", "rupees", "perKg", "gridShare"]
    tot = {k: 0.0 for k in keys}
    for s in range(cfg["runs"]):
        r = run(rule, cfg, seed=s, gain=gain)
        for k in keys:
            tot[k] += r[k]
    out = {k: tot[k] / cfg["runs"] for k in keys}
    out["rule"] = rule
    out["name"] = cfg["rules"][rule]["name"]
    return out


def table(cfg=None, gain=0.0):
    cfg = cfg or load()
    return [average(k, cfg, gain) for k in cfg["rules"]]


def best(cfg=None):
    cfg = cfg or load()
    return min(table(cfg), key=lambda r: r["perKg"])


def day_shape(cfg=None, day=40, sky=1.0):
    cfg = cfg or load()
    return [round(solar(day, h, cfg, clouds=sky), 3) for h in range(24)]


def curve(cfg=None):
    """Energy a kilogram against load, for drawing."""
    cfg = cfg or load()
    out = []
    for i in range(0, 101, 5):
        ld = i / 100.0
        out.append({"load": ld, "kwhKg": round(kwh_per_kg(ld, cfg), 2) if ld >= cfg["turndown"] else None})
    return out
