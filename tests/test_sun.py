import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from sun import model  # noqa: E402

CFG = model.load()


def test_the_sun_is_a_bell_and_is_gone_at_night():
    day = [model.solar(40, h, CFG, clouds=1.0) for h in range(24)]
    assert day[0] == 0 and day[23] == 0
    assert day[12] == max(day)
    assert abs(day[8] - day[16]) < 1e-9


def test_the_monsoon_takes_a_share():
    assert model.solar(200, 12, CFG, clouds=1.0) < model.solar(40, 12, CFG, clouds=1.0)


def test_the_stack_is_most_efficient_at_part_load():
    best = model.kwh_per_kg(CFG["bestLoad"], CFG)
    assert best < model.kwh_per_kg(1.0, CFG)
    assert best < model.kwh_per_kg(CFG["turndown"], CFG)
    assert best == CFG["kwhKgBest"]


def test_below_turndown_nothing_is_made():
    kg, kwh, load = model.hour_run(CFG["stackMW"] * CFG["turndown"] * .9, CFG, 0)
    assert kg == 0 and kwh == 0


def test_chasing_the_sun_means_a_cold_start_every_day():
    r = model.average("sun", CFG)
    assert r["starts"] > 300


def test_never_stopping_almost_never_starts():
    r = model.average("never", CFG)
    assert r["starts"] < 5


def test_chasing_the_sun_leaves_the_buyer_short():
    rows = {r["rule"]: r for r in model.table(CFG)}
    assert rows["sun"]["short"] > 10000
    assert rows["never"]["short"] < 500
    assert rows["flat"]["short"] < 500


def test_running_flat_out_buys_most_of_its_power():
    rows = {r["rule"]: r for r in model.table(CFG)}
    assert rows["flat"]["gridShare"] > .5
    assert rows["sun"]["gridShare"] < .1


def test_never_stopping_is_the_cheapest_rule():
    assert model.best(CFG)["rule"] == "never"


def test_a_better_electrode_is_worth_far_more_on_a_plant_that_is_short():
    """The whole point: the same electrode, two plants, two very different numbers."""
    base = {r["rule"]: r["perKg"] for r in model.table(CFG)}
    g = CFG["gain"]
    on_short = base["sun"] - model.average("sun", CFG, gain=g)["perKg"]
    on_full = base["never"] - model.average("never", CFG, gain=g)["perKg"]
    assert on_short > 20 * on_full


def test_the_better_electrode_turns_the_worst_rule_into_the_best():
    base = {r["rule"]: r["perKg"] for r in model.table(CFG)}
    assert model.average("sun", CFG, gain=CFG["gain"])["perKg"] < base["never"]


def test_runs_are_repeatable():
    assert model.run("smart", CFG, seed=2) == model.run("smart", CFG, seed=2)
