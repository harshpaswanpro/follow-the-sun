import { play } from './case.js'
import { field } from './scene.js'
import { month } from './model.js'
import D from './data.json'
const C = D.cfg, ROWS = Object.fromEntries(D.rows.map(r => [r.rule, r])), G = D.gains, N = Math.round
const PICKS = [['sun', 'Run on the sun, stop when it goes'], ['never', 'Never stop: minimum load overnight'], ['flat', 'Run flat out on solar and grid'], ['smart', 'Follow the sun, top up when low']]
const MONTHS = [
  ['February', 'Clear skies, long days. The easiest month the plant will get, and the one that makes a bad rule look fine.'],
  ['July', 'Monsoon. The array gives about a third less, and the weather changes day to day.'],
  ['November', 'Shorter days, clear air. The buyer still wants the same 430 kilograms every morning.']
]

play({
  repo: 'follow-the-sun', world: field, look: { exposure: 1.02, bloom: .3, threshold: .88, vignette: .28 }, env: .95, bakeAt: [0, 5, 10],
  first: { sun: 1, hour: 12, load: 0, tank: .5, rs: 0, head: 'cost of hydrogen', sub: 'before the month starts' },
  replay: 'Run it again', free: .5,
  views: {
    intro: t => t ? [[0, 9, 26], [0, 2.2, -4], 56] : [[-13, 7, 20], [-1, 2.0, -5], 50],
    play: t => t ? [[0, 10, 24], [0, 2.4, -5], 58] : [[-7, 7.5, 18], [0, 2.2, -5], 53],
    story: t => t ? [[0, 9.5, 25], [0, 2.3, -5], 57] : [[8, 7, 19], [1, 2.2, -5], 52]
  },
  game(api) {
    let i = 0, k = 1, elec = false; const ok = []
    const show = lock => {
      const h = api.html(`<div class="pk"><span>How to run the stack</span>${PICKS.map((p, n) =>
        `<button data-n="${n}" aria-pressed="${k === n}" ${lock ? 'disabled' : ''}>${p[1]}</button>`).join('')}</div>
      <div class="ex"><span>The stack</span><b>${C.stackMW} MW</b><small>next to a ${C.mw} MW array, buyer wants ${C.demandKg} kg a day<div class="tg"><button class="el" aria-pressed="${elec}" ${lock ? 'disabled' : ''}>${N(C.gain * 100)}% better electrode</button></div></small></div>`)
      h.querySelectorAll('.pk button').forEach(btn => btn.onclick = () => { k = +btn.dataset.n; api.snd.tone([392], 'sine', .1, .04, .1); show() })
      h.querySelector('.el').onclick = () => { elec = !elec; api.snd.tone([elec ? 523 : 349], 'sine', .1, .04, .1); show() }
    }
    const ask = () => {
      api.dots(3, i, ok)
      api.set({ sun: 1, hour: 12, load: 0, tank: .5, rs: 0, head: 'cost of hydrogen', sub: MONTHS[i][0].toLowerCase() })
      show(); api.say(MONTHS[i][0], MONTHS[i][1]); api.acts([['Run the month', go, 'go']], false)
    }
    const go = () => {
      show(true)
      const seed = [12, 200, 320][i]
      const r = month(PICKS[k][0], C, seed, elec ? C.gain : 0)
      api.say('Thirty days', 'The panels follow the sun, the skid lamps go green when the stack is making hydrogen, and the gauge is the tank.')
      api.acts([])
      api.set({
        go: true, t: 0, rate: .2,
        step: t => {
          const n = Math.min(r.line.length - 1, Math.floor(t * r.line.length)), e = r.line[n]
          api.set({ hour: e.hour, sun: Math.min(1, e.s / C.mw * 1.4), load: e.on ? Math.min(1, e.kg / 40) : 0,
            tank: e.tank / C.bufferKg, rs: r.perKg, head: 'cost of hydrogen',
            sub: `day ${e.day + 1}, ${String(e.hour).padStart(2, '0')}:00 — ` + (e.on ? 'making' : 'stack down') })
        },
        done: () => { if (api.mode === 'play') judge(r) }
      })
    }
    const judge = r => {
      const shortMonth = r.short / 12, best = ROWS.never.perKg
      const good = r.perKg <= best * 1.03 && shortMonth < 400
      ok.push(good); api.dots(3, i, ok); api.snd[good ? 'good' : 'bad']()
      api.set({ rs: r.perKg, load: 0, sub: `end of the month — ${N(r.short / 12)} kg short`, head: 'cost of hydrogen' })
      api.dials([
        ['Hydrogen cost', '₹' + r.perKg.toFixed(0), ' a kg', 1 - r.perKg / 420, r.perKg > best * 1.03],
        ['Short of the order', N(r.short / 12), ' kg', 1 - r.short / 30000, shortMonth > 400],
        ['Cold starts', N(r.starts / 12), '', r.starts / 400, r.starts / 12 > 20],
        ['Power off the grid', (r.gridShare * 100).toFixed(0), '%', r.gridShare, r.gridShare > .5]
      ])
      api.say(good ? 'That works' : shortMonth >= 400 ? 'The buyer was left short' : 'It can be run cheaper',
        (PICKS[k][0] === 'sun' ? `Chasing the sun means a cold start almost every morning and a tank that empties in bad weather: ${N(r.short / 12)} kilograms the buyer had to be supplied with from somewhere else, at ₹${C.greyRs} each.`
          : PICKS[k][0] === 'flat' ? `Running flat out never leaves the buyer short, but ${(r.gridShare * 100).toFixed(0)}% of the power came off the grid at ₹${C.gridRs} a unit instead of ₹${C.solarRs} from the array.`
            : PICKS[k][0] === 'smart' ? `Topping up on demand keeps the tank full, but the stack goes up and down: ${N(r.starts / 12)} cold starts in the month, each one costing warm-up energy and about ${C.startWear} hours of stack life.`
              : `Holding minimum load overnight costs some cheap night power and almost nothing else. One cold start a year instead of three hundred, and the tank never empties.`) +
        (elec ? ` With the better electrode this rule comes out at ₹${r.perKg.toFixed(0)} against ₹${ROWS[PICKS[k][0]].perKg.toFixed(0)} without it.` : ''))
      api.acts([[i < 2 ? 'Next month' : 'See the answer', () => { if (++i < 3) ask(); else end() }, 'go']])
    }
    const end = () => {
      api.dots(0, 0, [])
      api.set({ rs: ROWS.never.perKg, head: 'the cheapest rule', sub: 'never stop, minimum load overnight', load: .4, tank: .8, sun: 1, hour: 12 })
      api.dials([
        ['Chase the sun', '₹' + ROWS.sun.perKg.toFixed(0), '', .3, true],
        ['Never stop', '₹' + ROWS.never.perKg.toFixed(0), '', 1],
        ['Flat out', '₹' + ROWS.flat.perKg.toFixed(0), '', .2, true],
        ['Chase the sun + electrode', '₹' + G.sun.perKg.toFixed(0), '', 1]
      ])
      api.say(`${ok.filter(Boolean).length} of 3 months run well`,
        `Over a year the rule is worth about ₹${(ROWS.sun.perKg - ROWS.never.perKg).toFixed(0)} a kilogram. The ${N(C.gain * 100)}% electrode is worth ₹${(ROWS.sun.perKg - G.sun.perKg).toFixed(0)} a kilogram on the plant that chases the sun and ₹${(ROWS.never.perKg - G.never.perKg).toFixed(1)} on the one that never stops — the same electrode, forty times the value.`)
      api.acts([['See the answer', api.story, 'go'], ['Run it again', api.again]])
    }
    ask()
  },
  steps: [
    [`${C.kwhKgBest} kWh`, `a kilogram at ${N(C.bestLoad * 100)}% load, and worse either side of it`, `A stack is not a bucket. It is at its best at part load, and it will not hold below ${N(C.turndown * 100)}%. Below that it has to come off, and coming back on costs about ${C.warmKwh} kWh of warm-up and ${C.startWear} hours of its life.`, { load: .55, sun: 1, hour: 12, rs: ROWS.never.perKg, head: 'at its best', sub: `${N(C.bestLoad * 100)}% load` }],
    [`${N(ROWS.sun.starts)} cold starts`, 'a year, if the stack follows the sun', `One every morning. The warm-ups alone are ${N(ROWS.sun.starts * C.warmKwh / 1000)} MWh a year, and the ${N(ROWS.sun.starts * C.startWear / 1000)} thousand hours of stack life they eat is a bill of its own on a ₹${(C.stackRs / 1e7).toFixed(1)} crore stack.`, { load: 0, sun: .1, hour: 18, rs: ROWS.sun.perKg, head: 'chasing the sun', sub: 'stack down again' }],
    [`${N(ROWS.sun.short)} kg`, 'a year the buyer had to get from somewhere else', `A tank holds ${C.bufferKg} kilograms and the order is ${C.demandKg} a day, so three bad days in a row empties it. That hydrogen still has to be delivered, at ₹${C.greyRs} a kilogram instead of ₹${ROWS.never.perKg.toFixed(0)}.`, { load: 0, sun: .3, hour: 8, rs: ROWS.sun.perKg, head: 'short', sub: 'the tank is empty', tank: .02 }],
    [`₹${ROWS.never.perKg.toFixed(0)}`, 'a kilogram from the dullest rule on the list', `Hold minimum load through the night on cheap grid power and never let the stack go cold. One start a year instead of ${N(ROWS.sun.starts)}, a tank that never empties, and ₹${(ROWS.sun.perKg - ROWS.never.perKg).toFixed(0)} a kilogram less than chasing the sun.`, { load: .25, sun: .05, hour: 22, rs: ROWS.never.perKg, head: 'never stop', sub: 'minimum load, 3 a.m.', tank: .6 }],
    [`₹${(ROWS.sun.perKg - G.sun.perKg).toFixed(0)} against ₹${(ROWS.never.perKg - G.never.perKg).toFixed(1)}`, 'is what the same better electrode saves on two plants', `An electrode ${N(C.gain * 100)}% better is worth ₹${(ROWS.sun.perKg - G.sun.perKg).toFixed(0)} a kilogram on the plant that chases the sun, because every saved unit becomes hydrogen that did not have to be bought in. On the plant that never stops and already fills its tank, it is worth ₹${(ROWS.never.perKg - G.never.perKg).toFixed(1)}: the saving is vented. All of it is simulated. The first real step is to log stack voltage, current and hydrogen flow every minute for a month and fit the curve to the plant you have.`, { load: .5, sun: 1, hour: 11, rs: G.sun.perKg, head: 'with the electrode', sub: 'on the plant that was short', tank: .7 }]
  ]
})
