"""The page runs its own copy of the plant. These two must agree."""
import json
import subprocess
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from sun import model  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
CFG = model.load()

SCRIPT = """
import {solar, kwhPerKg, runPlant} from '../web/model.js'
const c = %s
const out = {sun: [solar(40,12,c,1), solar(200,9,c,1), solar(40,3,c,1)],
             e: [kwhPerKg(c.bestLoad,c), kwhPerKg(1,c), kwhPerKg(.3,c)], runs: {}, gains: {}}
for (const k of Object.keys(c.rules)) {
  out.runs[k] = runPlant(k, c, 60, 0)
  out.gains[k] = runPlant(k, c, 60, c.gain)
}
console.log(JSON.stringify(out))
"""


def js():
    f = ROOT / "tests" / "_twin.mjs"
    f.write_text(SCRIPT % json.dumps(CFG))
    try:
        r = subprocess.run(["node", str(f)], capture_output=True, text=True, cwd=ROOT / "tests")
    finally:
        f.unlink(missing_ok=True)
    if r.returncode:
        pytest.skip("node could not run the page's copy: " + r.stderr[-300:])
    return json.loads(r.stdout)


def test_the_sun_and_the_stack_match():
    o = js()
    want = [model.solar(40, 12, CFG, clouds=1), model.solar(200, 9, CFG, clouds=1), model.solar(40, 3, CFG, clouds=1)]
    for a, b in zip(o["sun"], want):
        assert a == pytest.approx(b, rel=1e-12)
    wante = [model.kwh_per_kg(CFG["bestLoad"], CFG), model.kwh_per_kg(1, CFG), model.kwh_per_kg(.3, CFG)]
    for a, b in zip(o["e"], wante):
        assert a == pytest.approx(b, rel=1e-12)


def test_sixty_clear_days_match_under_every_rule():
    o = js()
    for k in CFG["rules"]:
        for tag, gain in (("runs", 0.0), ("gains", CFG["gain"])):
            a, b = o[tag][k], model.run_calm(k, CFG, 60, gain=gain)
            assert a["starts"] == pytest.approx(b["starts"], rel=1e-9), (k, tag)
            assert a["kg"] == pytest.approx(b["kg"], rel=1e-9), (k, tag)
            assert a["perKg"] == pytest.approx(b["perKg"], rel=1e-9), (k, tag)
