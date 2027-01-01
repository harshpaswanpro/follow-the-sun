# Follow the sun?

A 2 MW electrolyser next to a 5 MW solar field, and a buyer who wants the same 430
kilograms of hydrogen every morning. The sun does not care about that.

**[Open it](https://harshpaswanpro.github.io/follow-the-sun/)** — pick an operating rule,
run a month, and watch the cost per kilogram.

![The efficiency curve, and what a better electrode saves under each rule](assets/rules.png)

## The problem

An electrolyser is not a bucket:

- It is at its most efficient near **55% load**, and worse either side.
- It will not hold below **20%**. Below that it comes off, and coming back on costs about
  **260 kWh of warm-up and nine hours of stack life** on a ₹9.2 crore stack.
- Solar power costs ₹2.70 a unit; grid power costs ₹6.40.
- If the tank runs dry the buyer still has to be supplied, at **₹430 a kilogram**.

Four rules, each averaged over 25 simulated years:

| Rule | Rs a kg | Short a year | Cold starts a year | Power off the grid |
|---|---|---|---|---|
| Run on the sun, stop when it goes | ₹334 | 29,282 kg | 365 | 1% |
| **Never stop: minimum load overnight** | **₹279** | **9 kg** | **1** | 21% |
| Run flat out on solar and grid | ₹368 | 0 kg | 365 | 63% |
| Follow the sun, top up when low | ₹302 | 0 kg | 703 | 20% |

Three findings worth the page:

1. **The dullest rule wins.** Holding minimum load through the night on cheap grid power
   never lets the stack go cold and never empties the tank: ₹55 a kilogram less than
   chasing the sun, for one cold start a year instead of 365.
2. **Chasing the sun fails twice.** A cold start every morning, and a tank that three bad
   days empties — 29 tonnes a year the buyer had to get somewhere else at ₹430.
3. **The same electrode is worth forty times more on one plant than another.** An electrode
   that takes 8% off the energy per kilogram saves **₹60 a kg** on the plant that chases the
   sun and **₹1.40** on the plant that never stops. On a plant that is short, saved energy
   becomes hydrogen that did not have to be bought in. On a plant that already fills its
   tank, the saving is vented. The electrode alone turns the worst rule into the best one:
   chasing the sun drops from ₹334 to ₹275, under the ₹279 of the best rule without it.

## Running it

```bash
pip install pyyaml pytest matplotlib
python -m sun             # prints both tables and writes web/data.json
python -m pytest tests    # 14 tests
npm install && node web/build.mjs
```

`tests/test_twin.py` runs the page's JavaScript copy of the plant against the Python one
and checks that they agree number for number, for every rule and with the electrode on and
off.

## Layout

```
config.yml         every number the model uses
src/sun/model.py   the solar profile, the efficiency curve, starts, wear and the four rules
web/model.js       the same plant in JavaScript, for the page
web/scene.js       the solar field at midday, in three.js
tests/             14 tests, including the Python/JavaScript twin
```

## What this is not

Every number in `config.yml` is one I chose: the efficiency curve, the start-up cost, the
degradation, the tariffs, the buffer size and the price of bought-in hydrogen. The solar
profile is a sine wave with weather on top, not a real site. The first real step on a live
plant is to log stack voltage, current and hydrogen flow every minute for a month and fit
the curve to the plant you actually have.

Nothing here is advice for a real project.

MIT licensed.
