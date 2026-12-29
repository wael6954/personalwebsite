// Project landmarks: small working objects around the ring that stand for real projects.
// Every number they show is measured in this scene (the streetcar's own arrival time and speed,
// the cyclists that actually pass the counter). Nothing here is project data or a live feed.
// Click one and the poster street opens on that project.
import * as THREE from 'three'

const TAU = Math.PI * 2
const INK = 0x1d2b3a, PAPER = 0xf4efe4, RED = 0xc8402f, AMBER = '#ffb347'

export function initLandmarks({ scene, camera, dom, projects, reduceMotion, canUse, openProject, getStreetcar, blockers = [] }) {
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, flatShading: true, ...o })
  const M = { ink: mat(INK), paper: mat(PAPER), grey: mat(0x8d959b), dark: mat(0x20242a), red: mat(RED), teal: mat(0x1f7a78), yellow: mat(0xf2b632), wood: mat(0x7a5236),
    fur: mat(0x9a6a40), furL: mat(0xd9bd94), antler: mat(0xe6d6b4), skin: mat(0xd9a57e), glass: mat(0x16202b, { roughness: 0.2 }) }
  const mesh = (key, geo, m, x, y, z, parent) => {
    const o = new THREE.Mesh(geo, m); o.name = 'Mark_' + key; o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o
  }
  const box = (k, w, h, d, m, x, y, z, p) => mesh(k, new THREE.BoxGeometry(w, h, d), m, x, y, z, p)
  const cyl = (k, r0, r1, h, m, x, y, z, p, n = 10) => mesh(k, new THREE.CylinderGeometry(r0, r1, h, n), m, x, y, z, p)
  const bar = (k, a, b, r, m, p) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = cyl(k, r, r, A.distanceTo(B), m, 0, 0, 0, p, 6)
    o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); return o
  }

  // a canvas-drawn sign face that is only redrawn when its text changes
  function face(key, w, h, px, draw, parent, x, y, z, ry = 0) {
    const cv = document.createElement('canvas'); cv.width = px; cv.height = Math.round(px * h / w)
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false }))
    o.name = 'Mark_' + key; o.position.set(x, y, z); o.rotation.y = ry; parent.add(o)
    let last = null
    return (v) => { if (v === last) return; last = v; const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); draw(c, cv.width, cv.height, v); tx.needsUpdate = true }
  }
  const font = (c, wt, s) => { c.font = `${wt} ${s}px Montserrat, "Segoe UI", sans-serif` }

  const items = []
  function place(key, title, test, a, r, faceOut) {
    const g = new THREE.Group(); g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r)
    g.rotation.y = Math.PI / 2 - a + (faceOut ? 0 : Math.PI)   // local +z looks out from, or in to, the park
    scene.add(g)
    const index = projects.findIndex((p) => test.test(p.title))
    return { key, title, index, g }
  }
  function finish(it, w, h, d, y, pinY) {
    const hit = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }))
    hit.position.y = y; hit.userData.item = it; it.g.add(hit); it.hit = hit
    it.pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), new THREE.MeshStandardMaterial({ color: RED, emissive: RED, emissiveIntensity: 0.55, flatShading: true }))
    it.pin.name = 'Mark_' + it.key; it.pin.scale.y = 1.35; it.pin.position.y = pinY; it.pinY = pinY; it.g.add(it.pin)
    items.push(it)
  }

  // --- 1. arrivals board beside the shelter (streetcar delay prediction) ---
  const stop = place('stop', 'Streetcar arrivals', /Predicting Streetcar/i, 0.178, 20.9, false)
  cyl('stop', 0.07, 0.09, 3.1, M.dark, 0, 1.55, 0, stop.g); box('stop', 2.3, 1.15, 0.2, M.ink, 0, 3.35, 0, stop.g); box('stop', 2.46, 0.1, 0.34, M.red, 0, 3.97, 0, stop.g)
  const drawStop = (c, w, h, v) => {
    c.fillStyle = '#0d141b'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9e2d3'; font(c, 600, h * 0.2); c.fillText('Next streetcar', w * 0.06, h * 0.3)
    c.fillStyle = AMBER; font(c, 700, h * 0.42); c.fillText(v, w * 0.06, h * 0.8)
  }
  const stopFaces = [face('stop', 2.1, 0.95, 420, drawStop, stop.g, 0, 3.35, 0.106), face('stop', 2.1, 0.95, 420, drawStop, stop.g, 0, 3.35, -0.106, Math.PI)]
  finish(stop, 2.6, 4.2, 0.9, 2.1, 4.75)

  // --- 2. bicycle counter + bike lane (city-wide bicycle demand) ---
  const LANE_R = 14.85
  const flat = (r0, r1, color, y) => {
    const o = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 120), new THREE.MeshStandardMaterial({ color, roughness: 0.9 })); o.rotation.x = -Math.PI / 2; o.position.y = y; o.receiveShadow = true; o.name = 'Mark_lane'; scene.add(o)
  }
  flat(LANE_R - 0.58, LANE_R + 0.58, 0x2e7a5a, 0.112); flat(LANE_R - 0.66, LANE_R - 0.58, 0xe8e4d8, 0.114); flat(LANE_R + 0.58, LANE_R + 0.66, 0xe8e4d8, 0.114)
  const BIKE_A = Math.PI / 2
  const bike = place('bike', 'Bicycle counter', /Bicycle Demand/i, BIKE_A, 13.4, true)
  box('bike', 1.05, 0.14, 0.5, M.grey, 0, 0.12, 0, bike.g); box('bike', 0.92, 2.5, 0.26, M.teal, 0, 1.44, 0, bike.g); box('bike', 1.0, 0.1, 0.34, M.paper, 0, 2.73, 0, bike.g)
  const drawBike = (c, w, h, v) => {
    c.fillStyle = '#f4efe4'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = '#17605e'; c.lineWidth = w * 0.035; c.lineCap = c.lineJoin = 'round'
    const y = h * 0.27, r = w * 0.15, x0 = w * 0.28, x1 = w * 0.72
    for (const x of [x0, x1]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke() }
    c.beginPath(); c.moveTo(x0, y); c.lineTo(w * 0.42, y - r * 1.15); c.lineTo(w * 0.63, y - r * 1.15); c.lineTo(w * 0.49, y); c.lineTo(x0, y); c.moveTo(w * 0.49, y); c.lineTo(w * 0.40, y - r * 1.5); c.moveTo(x1, y); c.lineTo(w * 0.61, y - r * 1.6); c.lineTo(w * 0.70, y - r * 1.7); c.stroke()
    c.textAlign = 'center'; font(c, 700, h * 0.26); c.fillText(v, w / 2, h * 0.72); font(c, 600, w * 0.125); c.fillText('bikes passed', w / 2, h * 0.83); c.fillText('this visit', w / 2, h * 0.9)
  }
  const bikeFaces = [face('bike', 0.76, 1.75, 256, drawBike, bike.g, 0, 1.66, 0.137), face('bike', 0.76, 1.75, 256, drawBike, bike.g, 0, 1.66, -0.137, Math.PI)]
  finish(bike, 1.4, 3.0, 0.9, 1.5, 3.5)
  let bikeCount = 0
  const riders = [[0.2, 0.168, 0x2f6fb0], [2.35, 0.19, 0xd9822b], [4.3, 0.152, 0x7a4b9a]].map(([a, sp, shirt]) => {
    const g = new THREE.Group(), S = mat(shirt), wheels = []; scene.add(g)
    for (const x of [-0.42, 0.42]) { const w = mesh('rider', new THREE.TorusGeometry(0.27, 0.028, 5, 16), M.dark, x, 0.3, 0, g); for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.012, 0.012), M.grey); s.rotation.z = i * Math.PI / 3; w.add(s) } wheels.push(w) }
    const F = M.red; bar('rider', [-0.42, 0.3, 0], [-0.14, 0.68, 0], 0.022, F, g); bar('rider', [-0.42, 0.3, 0], [0, 0.3, 0], 0.022, F, g); bar('rider', [0, 0.3, 0], [-0.16, 0.78, 0], 0.022, F, g); bar('rider', [-0.14, 0.68, 0], [0.31, 0.7, 0], 0.022, F, g); bar('rider', [0, 0.3, 0], [0.31, 0.7, 0], 0.022, F, g); bar('rider', [0.42, 0.3, 0], [0.29, 0.86, 0], 0.022, F, g); bar('rider', [0.3, 0.86, -0.18], [0.3, 0.86, 0.18], 0.018, M.dark, g)
    box('rider', 0.22, 0.05, 0.12, M.dark, -0.17, 0.8, 0, g)
    bar('rider', [-0.16, 0.86, 0], [0.08, 1.28, 0], 0.115, S, g)
    for (const z of [-0.13, 0.13]) bar('rider', [0.06, 1.2, z], [0.29, 0.88, z * 1.2], 0.04, S, g)
    mesh('rider', new THREE.IcosahedronGeometry(0.12, 1), M.skin, 0.16, 1.44, 0, g); for (const z of [-0.045, 0.045]) mesh('rider', new THREE.IcosahedronGeometry(0.017, 0), M.dark, 0.275, 1.46, z, g)
    const helmet = mesh('rider', new THREE.SphereGeometry(0.145, 10, 6, 0, TAU, 0, Math.PI / 2), M.paper, 0.15, 1.46, 0, g); helmet.rotation.z = -0.15
    const legs = [-1, 1].map((s) => ({ s, thigh: cyl('rider', 0.055, 0.045, 1, M.ink, 0, 0, 0, g, 6), shin: cyl('rider', 0.045, 0.035, 1, M.ink, 0, 0, 0, g, 6) }))
    return { g, a, sp, wheels, legs }
  })
  const up = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _k = new THREE.Vector3(), _d = new THREE.Vector3()
  const limb = (o, p, q) => { _d.copy(q).sub(p); o.scale.y = _d.length(); o.position.copy(p).add(q).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(up, _d.normalize()) }
  function moveRider(r, dt) {
    const before = r.a
    r.a += r.sp * dt
    // counted when the rider's angle crosses the counter (travel runs from +z toward +x, like the streetcar)
    const at = Math.PI / 2 - BIKE_A, k0 = Math.floor((before - at) / TAU), k1 = Math.floor((r.a - at) / TAU)
    if (k1 > k0) bikeCount++
    r.g.position.set(LANE_R * Math.sin(r.a), 0.11, LANE_R * Math.cos(r.a)); r.g.rotation.y = r.a
    const spin = r.a * LANE_R / 0.27, ped = spin * 0.38
    for (const w of r.wheels) w.rotation.z = -spin
    for (const l of r.legs) {
      const p = -ped + (l.s > 0 ? Math.PI : 0), z = l.s * 0.09
      _a.set(-0.14, 0.86, z); _b.set(Math.cos(p) * 0.12, 0.3 + Math.sin(p) * 0.12, z); _k.set((_a.x + _b.x) / 2 + 0.17, (_a.y + _b.y) / 2 + 0.05, z); limb(l.thigh, _a, _k); limb(l.shin, _k, _b)
    }
  }
  riders.forEach((r) => moveRider(r, 0)); bikeCount = 0

  // --- 3. speed camera with a speed display (automated speed enforcement) ---
  const ase = place('speed', 'Speed camera', /Speed Enforcement/i, 131 * Math.PI / 180, 21.1, false)
  cyl('speed', 0.07, 0.1, 3.0, M.grey, 0.75, 1.5, 0, ase.g); box('speed', 0.72, 0.95, 0.6, M.paper, 0.75, 3.15, 0, ase.g); box('speed', 0.8, 0.08, 0.7, M.ink, 0.75, 3.66, 0, ase.g)
  const lens = cyl('speed', 0.17, 0.17, 0.08, M.glass, 0.75, 3.3, 0.32, ase.g, 16); lens.rotation.x = Math.PI / 2; box('speed', 0.42, 0.16, 0.05, M.glass, 0.75, 2.92, 0.31, ase.g)
  cyl('speed', 0.06, 0.08, 2.2, M.grey, -0.75, 1.1, 0, ase.g); box('speed', 1.3, 1.5, 0.14, M.paper, -0.75, 2.75, 0, ase.g)
  const speedFace = face('speed', 1.2, 1.4, 300, (c, w, h, v) => {
    c.fillStyle = '#f7f4ec'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = '#1d2b3a'; c.lineWidth = w * 0.025; c.strokeRect(w * 0.04, w * 0.04, w * 0.92, h - w * 0.08)
    c.textAlign = 'center'; font(c, 700, h * 0.115); c.fillText('Streetcar', w / 2, h * 0.2); c.fillText('speed', w / 2, h * 0.31)
    c.fillStyle = '#0d141b'; c.fillRect(w * 0.13, h * 0.37, w * 0.74, h * 0.4); c.fillStyle = AMBER; font(c, 700, h * 0.34); c.fillText(v, w / 2, h * 0.69)
    c.fillStyle = '#1d2b3a'; font(c, 600, h * 0.09); c.fillText('km/h', w / 2, h * 0.89)
  }, ase.g, -0.75, 2.75, 0.075)
  finish(ase, 2.8, 3.9, 1.0, 1.95, 4.4)

  // --- 4. deer at a crossing sign (wildlife crossing sites) ---
  const wild = place('wild', 'Wildlife crossing', /Wildlife Crossing/i, -131 * Math.PI / 180, 21.6, false)
  cyl('wild', 0.05, 0.06, 2.4, M.grey, -0.6, 1.2, 0.75, wild.g)
  const dia = box('wild', 0.95, 0.95, 0.06, M.yellow, -0.6, 2.5, 0.75, wild.g); dia.rotation.z = Math.PI / 4
  const drawDeer = (c, w, h) => {
    c.clearRect(0, 0, w, h); c.strokeStyle = c.fillStyle = '#1b1b1b'; c.lineCap = c.lineJoin = 'round'; c.lineWidth = w * 0.045
    c.beginPath(); c.ellipse(w * 0.45, h * 0.54, w * 0.2, h * 0.1, -0.2, 0, TAU); c.fill()
    for (const [a, b, x, y] of [[0.3, 0.6, 0.18, 0.8], [0.34, 0.6, 0.32, 0.84], [0.57, 0.54, 0.66, 0.76], [0.61, 0.5, 0.78, 0.66]]) { c.beginPath(); c.moveTo(w * a, h * b); c.lineTo(w * x, h * y); c.stroke() }
    c.lineWidth = w * 0.08; c.beginPath(); c.moveTo(w * 0.6, h * 0.48); c.lineTo(w * 0.7, h * 0.32); c.stroke(); c.beginPath(); c.ellipse(w * 0.75, h * 0.3, w * 0.085, h * 0.045, 0.35, 0, TAU); c.fill()
    c.lineWidth = w * 0.028; for (const s of [0, 0.07]) { c.beginPath(); c.moveTo(w * (0.68 + s), h * 0.27); c.lineTo(w * (0.62 + s), h * 0.12); c.moveTo(w * (0.65 + s), h * 0.19); c.lineTo(w * (0.71 + s), h * 0.12); c.stroke() }
  }
  const wf = face('wild', 0.95, 0.95, 256, drawDeer, wild.g, -0.6, 2.5, 0.786); wf('x')
  wild.g.children[wild.g.children.length - 1].material.transparent = true
  const heads = []
  function deer(x, z, ry, s, buck) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(s); wild.g.add(g)
    const body = mesh('wild', new THREE.IcosahedronGeometry(0.42, 1), M.fur, 0, 1.0, 0, g); body.scale.set(1.45, 0.82, 0.68); const belly = mesh('wild', new THREE.IcosahedronGeometry(0.34, 1), M.furL, 0, 0.9, 0, g); belly.scale.set(1.4, 0.75, 0.6)
    for (const lx of [-0.38, 0.38]) for (const lz of [-0.15, 0.15]) { bar('wild', [lx, 0.85, lz], [lx * 1.05, 0.42, lz], 0.06, M.fur, g); bar('wild', [lx * 1.05, 0.42, lz], [lx * 1.0, 0.02, lz], 0.038, M.dark, g) }
    const tail = mesh('wild', new THREE.ConeGeometry(0.09, 0.24, 6), M.furL, -0.62, 1.12, 0, g); tail.rotation.z = 2.3
    const n = new THREE.Group(); n.position.set(0.46, 1.12, 0); g.add(n); heads.push(n)
    bar('wild', [0, 0, 0], [0.24, 0.52, 0], 0.115, M.fur, n); const hd = mesh('wild', new THREE.IcosahedronGeometry(0.15, 1), M.fur, 0.33, 0.6, 0, n); hd.scale.set(1.35, 0.95, 0.85); const mz = mesh('wild', new THREE.IcosahedronGeometry(0.085, 1), M.furL, 0.52, 0.55, 0, n); mz.scale.x = 1.3; mesh('wild', new THREE.IcosahedronGeometry(0.035, 0), M.dark, 0.63, 0.57, 0, n)
    for (const s2 of [-1, 1]) {
      const e = mesh('wild', new THREE.ConeGeometry(0.055, 0.2, 5), M.fur, 0.24, 0.74, s2 * 0.14, n); e.rotation.x = s2 * 0.9; mesh('wild', new THREE.IcosahedronGeometry(0.022, 0), M.dark, 0.4, 0.65, s2 * 0.115, n)
      if (buck) { bar('wild', [0.27, 0.72, s2 * 0.06], [0.16, 0.98, s2 * 0.2], 0.022, M.antler, n); bar('wild', [0.16, 0.98, s2 * 0.2], [0.26, 1.24, s2 * 0.26], 0.018, M.antler, n); bar('wild', [0.16, 0.98, s2 * 0.2], [0.02, 1.16, s2 * 0.24], 0.016, M.antler, n); bar('wild', [0.22, 1.1, s2 * 0.23], [0.36, 1.16, s2 * 0.3], 0.014, M.antler, n) }
    }
  }
  deer(0.55, -0.35, -0.35, 1.1, true); deer(-0.35, -1.7, -0.9, 0.92, false)
  finish(wild, 3.2, 3.2, 3.0, 1.6, 3.75); wild.pin.position.x = -0.1

  // --- hover label + click ---
  const tip = document.createElement('div'); tip.id = 'mark-tip'; tip.setAttribute('aria-hidden', 'true'); tip.hidden = true; document.body.appendChild(tip)
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hits = items.filter((i) => i.index >= 0).map((i) => i.hit)
  function at(e) {
    if (!canUse()) return null
    ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera)
    const h = ray.intersectObjects(hits, false)[0]; if (!h) return null
    const wall = ray.intersectObjects(blockers, false)[0]                         // no clicking through a building
    return wall && wall.distance < h.distance ? null : h.object.userData.item
  }
  let hover = null
  const setHover = (it, e) => {
    if (it !== hover) { hover = it; dom.style.cursor = it ? 'pointer' : ''; tip.hidden = !it; if (it) { tip.innerHTML = '<b></b><span></span>'; tip.firstChild.textContent = it.title; tip.lastChild.textContent = 'See the project' } }
    if (it && e) { tip.style.left = Math.min(e.clientX + 16, window.innerWidth - 210) + 'px'; tip.style.top = Math.max(8, e.clientY - 58) + 'px' }
  }
  dom.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (hover || canUse())) setHover(at(e), e) })
  dom.addEventListener('pointerleave', () => setHover(null))
  let down = null
  dom.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY } })
  dom.addEventListener('click', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return   // a drag or swipe is not a click
    const it = at(e); if (!it) return
    setHover(null); setTimeout(() => openProject(it.index), 0)                     // after the poster street's own click handler
  })

  function update(t, dt, rowOpen) {
    const s = getStreetcar()
    stopFaces.forEach((f) => f(!s.started ? 'Parked' : s.dwell > 0 ? 'At stop' : s.eta < 2.5 ? 'Due' : Math.round(s.eta) + ' s'))
    speedFace(String(Math.round(s.kmh)))
    for (const r of riders) { r.g.visible = !rowOpen; if (!reduceMotion) moveRider(r, dt) }
    bikeFaces.forEach((f) => f(String(bikeCount)))
    if (!reduceMotion) heads.forEach((h, i) => { h.rotation.z = -Math.max(0, Math.sin(t * 0.35 + i * 2.4)) * (i ? 1.15 : 0.12); h.rotation.y = Math.sin(t * 0.5 + i) * 0.22 })
    for (const it of items) { it.pin.visible = !rowOpen; it.pin.position.y = it.pinY + (reduceMotion ? 0 : Math.sin(t * 2 + it.index) * 0.1); it.pin.rotation.y = reduceMotion ? 0 : t * 0.9; const k = it === hover ? 1.35 : 1; it.pin.scale.set(k, k * 1.35, k) }
    if (hover && !canUse()) setHover(null)
  }
  return { update, hitAt: (e) => !!at(e), items, get bikes() { return bikeCount } }
}
