// The same plant as in src/sun/model.py, with the weather switched off.
// tests/test_twin.py checks that both files give the same numbers.
export function solar(day, hour, c, sky = 1) {
  if (hour < 6 || hour > 18) return 0
  const bell = Math.sin(Math.PI * (hour - 6) / 12)
  const season = 1 + .12 * Math.sin(2 * Math.PI * (day - 60) / 365)
  const d = ((day % 365) + 365) % 365
  const wet = d >= 150 && d <= 260 ? 1 - c.monsoon : 1
  return c.mw * bell * season * wet * sky
}

export function kwhPerKg(load, c, fade = 0) {
  if (load <= 0) return Infinity
  const d = load - c.bestLoad
  return (c.kwhKgBest + c.kwhKgSpread * d * d / (c.bestLoad ** 2)) * (1 + fade)
}

export function hourRun(powerMW, c, fade) {
  const load = Math.min(1, powerMW / c.stackMW)
  if (load < c.turndown) return [0, 0, 0]
  const kwh = load * c.stackMW * 1000
  return [kwh / kwhPerKg(load, c, fade), kwh, load]
}

// days of clear sky, or pass a skies array for weather
export function runPlant(rule, c, days, gain = 0, skies = null) {
  let tank = c.bufferKg * .5, hours = 0, starts = 0, grid = 0, sunKwh = 0, short = 0, made = 0
  let on = false
  const line = []
  for (let day = 0; day < days; day++) {
    const sky = skies ? skies[day % skies.length] : 1
    const fade = c.fadePer1000 * hours / 1000 - gain
    for (let hour = 0; hour < 24; hour++) {
      const s = solar(day, hour, c, sky)
      let want = 0, useGrid = 0
      if (rule === 'flat') { want = c.stackMW; useGrid = Math.max(0, want - s) }
      else if (rule === 'never') { want = Math.max(c.stackMW * c.turndown, Math.min(s, c.stackMW)); useGrid = Math.max(0, want - s) }
      else if (rule === 'sun') { want = Math.min(s, c.stackMW) }
      else {
        want = Math.min(s, c.stackMW)
        if (tank < c.bufferKg * .35 && want < c.stackMW * c.turndown) { want = c.stackMW * c.bestLoad; useGrid = want }
        else if (tank < c.bufferKg * .55 && want < c.stackMW * c.bestLoad) { useGrid = c.stackMW * c.bestLoad - want; want = c.stackMW * c.bestLoad }
      }
      const full = tank >= c.bufferKg - 1
      let vent = false
      if (full) {
        if (rule === 'never') { want = c.stackMW * c.turndown; useGrid = Math.max(0, want - s); vent = true }
        else { want = 0; useGrid = 0 }
      }
      const [kg, kwh] = hourRun(want, c, fade)
      if (kg > 0) {
        if (!on) { starts++; grid += c.warmKwh; hours += c.startWear; on = true }
        hours++; made += kg
        if (!vent) tank = Math.min(c.bufferKg, tank + kg)
        const took = Math.min(useGrid * 1000, kwh)
        grid += took; sunKwh += kwh - took
      } else on = false
      if (skies) line.push({ day, hour, s, kg, tank, on })
    }
    const out = Math.min(tank, c.demandKg)
    short += c.demandKg - out
    tank -= out
  }
  const years = days / 365
  const energy = sunKwh * c.solarRs + grid * c.gridRs
  const wear = c.stackRs * hours / c.lifeHours
  const rupees = energy + wear + short * c.greyRs
  const delivered = c.demandKg * days - short
  return { kg: made / years, short: short / years, starts: starts / years, hours: hours / years,
           grid: grid / 1000 / years, sun: sunKwh / 1000 / years, rupees: rupees / years,
           perKg: rupees / Math.max(1, delivered), gridShare: grid / Math.max(1, grid + sunKwh), line }
}

// a month the page can watch, with weather
export function month(rule, c, seed, gain = 0) {
  let s = (seed * 2654435761) % 2147483647 || 17
  const rnd = () => (s = s * 48271 % 2147483647) / 2147483647
  const g = () => (rnd() + rnd() + rnd() - 1.5) * 1.15
  const skies = Array.from({ length: 30 }, () => Math.max(.12, 1 - Math.abs(g() * c.cloud)))
  return { ...runPlant(rule, c, 30, gain, skies), skies }
}
