// A solar field at midday, two electrolyser skids and a hydrogen tank.
import * as T from 'three'
import { builder, S, steel, chrome, tex, canvas, blotch, concreteC } from './stage.js'

const COLS = 7, ROWS = 5, DX = 5.4, DZ = 4.6

export function field() {
  const scene = new T.Scene(), room = new T.Group(), b = builder(room); scene.add(room)
  scene.fog = new T.FogExp2('#cfe0ee', .0065)
  const sky = canvas(16, 256, (g, w, h) => {
    const k = g.createLinearGradient(0, 0, 0, h)
    k.addColorStop(0, '#2f6fb5'); k.addColorStop(.45, '#7fb3de'); k.addColorStop(.78, '#cfe3f2'); k.addColorStop(1, '#e8e2d2')
    g.fillStyle = k; g.fillRect(0, 0, w, h)
  })
  scene.background = tex(sky); scene.background.mapping = T.EquirectangularReflectionMapping

  // ---- ground
  const dirt = canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#b09271'; g.fillRect(0, 0, w, h)
    blotch(g, w, h, 42, '122,98,72', .3, 120); blotch(g, w, h, 26, '160,142,112', .25, 90)
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(112,126,84,${.05 + Math.random() * .12})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 0, 7); g.fill() }
  })
  const gr = b.add(new T.PlaneGeometry(300, 300), S('#9d8163', { map: tex(dirt, 26, 26), roughness: .97 }), 0, 0, -10, room)
  gr.rotation.x = -Math.PI / 2

  // ---- the array
  const frameM = steel('#b9c0c6', { roughness: .45 })
  const glassM = new T.MeshPhysicalMaterial({ color: '#0d1733', roughness: .22, metalness: .15, clearcoat: .7, clearcoatRoughness: .12, envMapIntensity: .28 })
  const gridM = new T.MeshBasicMaterial({ color: '#223358' })
  const panels = []
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const g = new T.Group(); g.position.set((c - (COLS - 1) / 2) * DX, 0, -14 - r * DZ); room.add(g)
    g.rotation.x = -.42
    const p = b.box(4.9, .12, 2.4, glassM, 0, 1.5, 0, g, .02)
    for (let k = -2; k <= 2; k++) b.box(.05, .14, 2.4, gridM, k * 1.0, 1.52, 0, g, .01)
    b.box(5.0, .08, 2.5, frameM, 0, 1.42, 0, g, .02)
    g.rotation.x = 0
    const post = new T.Group(); post.position.copy(g.position); room.add(post)
    for (const q of [-1, 1]) b.cyl(.09, .09, 1.5, frameM, q * 1.9, .75, 0, post, 9)
    b.box(4.4, .1, .1, frameM, 0, 1.4, 0, post, .02)
    g.position.y = .6; g.rotation.x = -.42
    panels.push(g)
  }
  // a service track down the middle
  b.add(new T.PlaneGeometry(7, 120), S('#9c8a6e', { roughness: .95 }), 0, .02, -12, room).rotation.x = -Math.PI / 2

  // ---- the plant: a concrete pad at the near end
  const pad = b.add(new T.PlaneGeometry(26, 13), S('#b4b4ae', { map: tex(concreteC('#bdbdb6', '#9a9a94'), 5, 3), roughness: .9 }), 0, .04, 4, room)
  pad.rotation.x = -Math.PI / 2
  const canM = S('#e8ecee', { roughness: .48, metalness: .1 })
  const skids = []
  for (const x of [-6.5, -1.2]) {
    const g = new T.Group(); g.position.set(x, 0, 2.4); room.add(g)
    b.box(4.6, .3, 2.6, S('#9ea4a6', { roughness: .85 }), 0, .15, 0, g, .04)
    b.box(4.4, 2.5, 2.4, canM, 0, 1.55, 0, g, .06)
    for (let i = -4; i <= 4; i++) b.box(.07, 2.4, .04, S('#cfd6da', { roughness: .6 }), i * .45, 1.55, 1.22, g, .01)
    b.box(1.5, 1.2, .08, S('#2b3a44', { roughness: .5 }), -1.2, 1.6, 1.24, g, .03)
    const lamp = b.add(new T.SphereGeometry(.13, 10, 8), new T.MeshBasicMaterial({ color: '#56e08a' }), 1.6, 2.5, 1.24, g)
    b.box(1.2, .5, 1.0, S('#7e878c', { roughness: .7 }), 0, 3.05, 0, g, .05)
    const plate = b.sheet(2.2, .44, 340, 68, 0, 2.4, 1.23, 0, g, .95)
    plate.g.fillStyle = '#16212a'; plate.g.fillRect(0, 0, 340, 68)
    plate.g.fillStyle = '#7fd4ff'; plate.g.font = '600 32px sans-serif'; plate.g.textAlign = 'center'
    plate.g.fillText('ELECTROLYSER', 170, 46); plate.up()
    skids.push({ g, lamp })
  }
  // the buffer: a bullet tank on saddles
  const tankG = new T.Group(); tankG.position.set(6.6, 0, 2.2); room.add(tankG)
  const shell = b.cyl(1.35, 1.35, 6.2, S('#dfe4e7', { roughness: .35, metalness: .3 }), 0, 2.1, 0, tankG, 32)
  shell.rotation.z = Math.PI / 2
  for (const q of [-1, 1]) { const cap = b.add(new T.SphereGeometry(1.35, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), S('#dfe4e7', { roughness: .35, metalness: .3 }), q * 3.1, 2.1, 0, tankG); cap.rotation.z = q * Math.PI / 2 }
  for (const q of [-1, 1]) { b.box(1.2, 1.4, 2.2, S('#a9aeb0', { roughness: .85 }), q * 2.0, .7, 0, tankG, .04) }
  b.box(1.4, .5, .08, new T.MeshBasicMaterial({ color: '#c0392b' }), 0, 3.3, 1.36, tankG, .02)
  const gauge = b.sheet(2.0, .9, 300, 135, 0, 2.2, 1.4, 0, tankG, .95)
  // a compressor and a transformer
  b.box(2.0, 1.4, 1.4, S('#6f7a80', { roughness: .7 }), 3.0, .7, 5.4, room, .05)
  b.box(1.6, 1.8, 1.6, S('#8a8f7e', { roughness: .8 }), -9.5, .9, 5.2, room, .05)
  for (const q of [-1, 1]) b.cyl(.06, .06, 1.2, chrome(), -9.5 + q * .4, 2.4, 5.2, room, 7)
  // pipes from the skids to the tank
  for (const y of [.6, 1.3]) b.box(13.5, .16, .16, S('#c3cace', { roughness: .4, metalness: .3 }), -1.2, y, 3.9, room, .06)
  // a fence at the back of the pad and a pole with the board
  for (let i = -7; i <= 7; i++) b.cyl(.06, .06, 1.8, steel('#8d9499'), i * 2.2, .9, 8.4, room, 7)
  b.add(new T.PlaneGeometry(31, 1.7), new T.MeshBasicMaterial({ color: '#9aa3a8', transparent: true, opacity: .25, side: T.DoubleSide }), 0, .9, 8.4, room)
  const mast = new T.Group(); mast.position.set(9.6, 0, 6.4); room.add(mast)
  b.cyl(.13, .16, 5.2, steel('#9aa2a6'), 0, 2.6, 0, mast, 10)
  const board = b.sheet(5.4, 2.4, 700, 310, 0, 5.4, 0, 0, mast, .96)

  // ---- light
  scene.add(new T.HemisphereLight('#dceaf8', '#7a6347', .95))
  const sunL = new T.DirectionalLight('#fff3de', 2.0); sunL.position.set(-6, 26, 10); sunL.castShadow = true
  sunL.shadow.mapSize.set(1024, 1024)
  const sc = sunL.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 30; sc.bottom = -24; sc.far = 80
  scene.add(sunL, new T.DirectionalLight('#cfe2f7', .5).translateX(10).translateY(10).translateZ(-16))

  let st = { sun: 1, load: 0, tank: .5, rs: 0, head: '', sub: '', hour: 12 }
  const paint = () => {
    const s = Math.max(0, Math.min(1, st.sun))
    // the panels tip with the hour and the sun moves across
    const a = (st.hour - 12) / 6
    for (const p of panels) p.rotation.x = -.42 + .30 * a
    sunL.position.set(-a * 22, 6 + 22 * s, 10 - a * 4)
    sunL.intensity = .5 + 1.7 * s
    scene.fog.color.setHex(s > .5 ? 0xcfe0ee : 0xb9c6d4)
    for (const k of skids) k.lamp.material.color.set(st.load > 0 ? (st.load > .75 ? '#ffd76a' : '#56e08a') : '#515b60')
    // the tank gauge
    const g = gauge.g, W = 300, H = 135
    g.fillStyle = '#18222a'; g.fillRect(0, 0, W, H)
    g.fillStyle = '#7f8e99'; g.font = '600 19px sans-serif'; g.textAlign = 'left'
    g.fillText('BUFFER', 16, 28)
    g.fillStyle = '#243039'; g.fillRect(16, 44, W - 32, 34)
    const t = Math.max(0, Math.min(1, st.tank))
    g.fillStyle = t < .2 ? '#ff9a6b' : '#7fd4ff'; g.fillRect(16, 44, (W - 32) * t, 34)
    g.fillStyle = '#e8eff5'; g.font = '700 30px sans-serif'
    g.fillText((t * 100).toFixed(0) + '%', 16, 116)
    gauge.up()
    // the board on the mast
    const q = board.g, BW = 700, BH = 310
    q.fillStyle = '#10202c'; q.fillRect(0, 0, BW, BH)
    q.fillStyle = '#6d8696'; q.font = '600 25px sans-serif'; q.textAlign = 'left'
    q.fillText((st.head || 'COST OF HYDROGEN').toUpperCase(), 32, 46)
    q.fillStyle = '#ffce6a'; q.font = '700 108px sans-serif'
    q.fillText('₹' + (st.rs || 0).toFixed(0), 28, 152)
    q.fillStyle = '#93a8b6'; q.font = '500 30px sans-serif'
    q.fillText('a kilogram', 30, 196)
    q.fillStyle = '#9fb4c2'; q.font = '500 23px sans-serif'
    q.fillText(st.sub || '', 30, 262)
    board.up()
  }
  const set = o => { Object.assign(st, o); paint() }
  set({})

  let t = 0
  const frame = (now, dt, calm) => {
    t += dt
    if (calm) return
    if (st.go) { const was = st.t; st.t = Math.min(1, st.t + dt * st.rate); if (st.t !== was) st.step?.(st.t); if (st.t >= 1) { st.go = false; st.done?.() } }
  }
  return { scene, room, live: true, set, frame }
}
