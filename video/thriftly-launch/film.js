const PARTS = [
  ['Shopper ratings', 30, 100],
  ['What reviews mention', 20, 92.5],
  ['Range of goods', 10, 98.5],
  ['Neighborhood', 10, 81.6],
  ['Staff', 5, 79],
  ['Prices', 5, 65],
  ['Few low ratings', 5, 100],
  ['Number of ratings', 5, 100],
  ['Access and parking', 5, 70.2],
  ['Opening hours', 5, 84.2],
]
const $ = (q) => document.querySelector(q),
  D = window.DATA,
  { cities: CITIES } = window.CITIES,
  W = 1920,
  H = 1080
const cl = (v) => Math.min(1, Math.max(0, v)),
  mix = (a, b, k) => a + (b - a) * k,
  slow = ease.inOut
// A spring as Apple describes it: response in seconds, and damping (1 never overshoots).
const spring = (t, at, response = 0.5, damp = 1) => {
  const x = t - at
  if (x <= 0) return 0
  const w = (2 * Math.PI) / response
  if (damp >= 1) return 1 - Math.exp(-w * x) * (1 + w * x)
  const d = w * Math.sqrt(1 - damp * damp)
  return 1 - Math.exp(-damp * w * x) * (Math.cos(d * x) + ((damp * w) / d) * Math.sin(d * x))
}
const show = (id, on) => {
  const e = $(id)
  e.style.visibility = on ? 'visible' : 'hidden'
  return on ? e : null
}
const rgb = (a, b, k) => `rgb(${a.map((v, i) => Math.round(mix(v, b[i], k))).join()})`
document.querySelectorAll('.line [data-w]').forEach((d) => {
  const words = d.textContent.split(' ')
  d.textContent = ''
  words.forEach((w, i) => {
    const s = document.createElement('span')
    s.textContent = w
    if (i) d.append(' ')
    d.append(s)
  })
})
function line(id, t, a, b, { gap = 0.05, r = 0.45 } = {}) {
  const el = $(id),
    out = b ? cl((t - b) / 0.22) : 0
  if (!show(id, t >= a && out < 1)) return
  el.style.opacity = 1 - out * out
  el.style.filter = out ? `blur(${16 * out * out}px)` : 'none'
  el.querySelectorAll('span').forEach((s, i) => {
    const k = spring(t, a + i * gap, r)
    s.style.opacity = cl((t - a - i * gap) / 0.2)
    s.style.transform = k > 0.9995 ? 'none' : `translateY(${(1 - k) * 0.4}em) scale(${mix(0.92, 1, k)})`
    s.style.filter = k < 0.985 ? `blur(${(1 - k) * 18}px)` : 'none'
  })
}

// ---- the score colors, as in lib/score-color.ts
const STOPS = [
  [40, 0.7, 0.085, 25],
  [52, 0.765, 0.115, 65],
  [64, 0.79, 0.13, 120],
  [73, 0.695, 0.15, 150],
  [87, 0.575, 0.155, 158],
]
function scoreFill(v) {
  v = Math.max(40, Math.min(87, v))
  let i = 0
  while (i < 3 && v > STOPS[i + 1][0]) i++
  const a = STOPS[i],
    b = STOPS[i + 1],
    k = (v - a[0]) / (b[0] - a[0]),
    L = mix(a[1], b[1], k)
  return [`oklch(${L} ${mix(a[2], b[2], k)} ${mix(a[3], b[3], k)})`, L > 0.66 ? '#1c1917' : '#fff']
}
// ---- names
const chains = [
  ['Goodwill', 'Salvation Army', 'Savers', 'Goodwill'],
  ['Vintage and Love', 'Bad Madge & Co.', 'Thrash City', 'Vintage and Love'],
  ['Buffalo Exchange', 'Out of the Closet', 'Goodwill'],
  ['Day to Day Vintage', 'Second Wave Thrift', 'Hunt & Gather'],
  ['Savers', 'Salvation Army', 'Buffalo Exchange', 'Savers'],
]
$('#tick').innerHTML = chains
  .map(
    (r, i) =>
      `<div id="k${i}" class="${i % 2 ? 'w' : ''}" style="top:${40 + i * 236}px">${r.map((x) => `<span style="margin-right:.42em">${x}</span>`).join('')}</div>`,
  )
  .join('')
const PTS = PARTS.map((p) => Math.floor((p[1] * p[2]) / 100)),
  CY = (i) => 195 + i * 84
;[...PARTS.keys()]
  .sort((a, b) => (((PARTS[b][1] * PARTS[b][2]) / 100) % 1) - (((PARTS[a][1] * PARTS[a][2]) / 100) % 1))
  .slice(0, 91 - PTS.reduce((a, b) => a + b))
  .forEach((i) => PTS[i]++)
$('#chart').innerHTML =
  '<h3>Red White & Blue Thrift Store</h3>' +
  PARTS.map((p, i) => `<div class="cr" style="top:${CY(i)}px"><span>${p[0]}</span><div><i></i></div><u class="num"><b></b> / ${p[1]}</u></div>`).join(
    '',
  )
// ---- dots. The country's points are whole numbers, so spread each inside its own square before going close.
let seed = 11
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const US = [...D.us, ...D.around, ...D.stores.map((s) => s.p)]
  .filter((p) => !CITIES.some((c) => Math.hypot(p[0] - c.at[0], p[1] - c.at[1]) < 16.5))
  .map((p) => [p[0] + rnd() - 0.5, p[1] + rnd() - 0.5])
  .concat(CITIES.flatMap((c) => c.dots))
const SDF = window.SDF,
  SD = SDF.stores.map((s) => ({ ...s, fill: s.raw != null ? scoreFill(s.raw)[0] : '#b9b9c1' })),
  HERO = SD[0].p,
  MID = [989, 612],
  Z0 = 0.82,
  ZC = 21,
  ZF = 49,
  ZH = 62
const FILTERS = [
  ['Open now', 20, (s) => s.open],
  ['Local shops', 21, (s) => s.local],
  ['Within 5 miles', 22, (s) => s.mi <= 5],
  ['Open now, 80+', 23, (s) => s.open && s.raw >= 80],
]
const EIGHT = SD.filter(FILTERS[3][2]).sort((a, b) => b.raw - a.raw),
  SHORT = {
    'The Salvation Army Thrift Store & Donation Center': 'The Salvation Army',
    'OB Thrift Store & Vintage Clothing': 'OB Thrift Store',
    'The Baby Resale LLC': 'The Baby Resale',
  }
$('#rows').innerHTML = EIGHT.map((s) => {
  const [c, k] = scoreFill(s.raw)
  return `<div><b class="num" style="background:${c};color:${k}">${s.s}</b><i>${SHORT[s.n] || s.n}</i><u class="num">${s.mi.toFixed(1)} mi</u></div>`
}).join('')
const RY = (i) => 68 + i * 120
// The old way. Invented, unnamed results on purpose: no real store is shown as a bad trip.
const GR = [
    ['Thrift Store', '4.3', 1],
    ['Thrift Shop', '4.4', 1],
    ['Thrift Store', '4.3'],
    ['Thrift Shop', '4.3'],
    ['Thrift Store', '4.4'],
    ['Second Hand Store', '4.3'],
    ['Thrift Shop', '4.4'],
    ['Thrift Store', '4.3'],
    ['Thrift Store', '4.4'],
    ['Thrift Shop', '4.3'],
  ],
  GY = (i) => i * 240
$('#glist').innerHTML = GR.map(
  ([n, r, ad], i) => `<div class="gr" style="top:${GY(i)}px"><em>${ad ? 'Sponsored' : ''}</em><b>${n}</b><u>${r} <s>★★★★</s>★</u><q></q></div>`,
).join('')
const lerpCam = (a, b, k, kz = k) => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: a.z * Math.pow(b.z / a.z, kz) })
const US0 = { x: MID[0], y: MID[1], z: Z0 }
const was = (T) => (T < 4 ? T : T < 18 ? 10 : T < 30 ? T - 4 : T < 33 ? 26 + (T - 30) / 1.5 : T < 37 ? T - 3 : T < 51 ? T - 2 : T - 0.5)
function cam(t, T = 99) {
  if (T < 4) {
    const p = ease.in(cl((T - 3.5) / 0.5)), // the push in also brings the middle of the map to the middle of the screen
      z = ZF * (1 + (0.05 * T) / 4) * (1 + 5 * p)
    return { x: SDF.center[0] - ((430 / ZF / 1.05) * (1 - p)) / (1 + 5 * p), y: SDF.center[1], z }
  }
  if (t < 26) {
    const z = ZF * mix(0.72, 1, spring(t, 18, 0.8)) * (1 + (0.06 * (t - 18)) / 6)
    return { x: SDF.center[0] - 430 / z, y: SDF.center[1], z }
  }
  const back = slow(cl((t - 54.95) / 1.9)),
    z = ZH * Math.pow(Z0 / ZH, back) * (1 + 0.02 * cl((t - 52) / 3) * (1 - back)) * (1 + 0.03 * cl((t - 57) / 3)),
    k = slow(cl(back * 1.6 - 0.6))
  const sx = mix(0, (HERO[0] - MID[0]) * Z0, k),
    sy = mix(0, (HERO[1] - MID[1]) * Z0, k)
  return { x: HERO[0] - sx / z, y: HERO[1] - sy / z, z }
}

// ---- Making room for words without bending the country. Every dot slides along the line from the middle through itself,
// and only as far as the border on that line, so the outline never changes and no dot leaves it.
const LA = 610 / Z0,
  LB = 292 / Z0,
  LC = [MID[0], MID[1] + 22 / Z0],
  EDGE = window.OUTLINE.flatMap((r) => r.map((p, i) => [p, r[(i + 1) % r.length]]))
const ROOM = US.map(([x, y]) => {
  const dx = x - LC[0],
    dy = y - LC[1],
    r = Math.hypot(dx, dy) || 1e-6,
    ux = dx / r,
    uy = dy / r,
    hit = []
  for (const [p, q] of EDGE) {
    const c1 = ux * (p[1] - LC[1]) - uy * (p[0] - LC[0]),
      c2 = ux * (q[1] - LC[1]) - uy * (q[0] - LC[0])
    if (c1 > 0 === c2 > 0) continue
    const k = c1 / (c1 - c2),
      s = ux * (mix(p[0], q[0], k) - LC[0]) + uy * (mix(p[1], q[1], k) - LC[1])
    if (s > 0) hit.push(s)
  }
  hit.sort((a, b) => a - b)
  let i = 0
  while (i < hit.length && hit[i] < r) i++
  if (i % 2 || i >= hit.length) return [x, y] // on the shore line itself: leave it
  const s0 = i ? hit[i - 1] : 0,
    s1 = hit[i],
    a = 1 / Math.hypot(ux / LA, uy / LB)
  if (s0 >= a) return [x, y]
  const lo = Math.min(Math.max(s0, a), s1 - Math.min(5, (s1 - s0) / 2)),
    to = lo + ((r - s0) * (s1 - lo)) / (s1 - s0)
  return [LC[0] + ux * to, LC[1] + uy * to]
})
const parted = (t) => (t < 4 ? spring(t, 1.94, 0.5) * (1 - spring(t, 3.3, 0.3)) : t > 56 ? spring(t, 56.5, 0.8) : 0)
const quiet = (t) =>
  t < 2
    ? [960, 470, 1060, 360, mix(0.12, 1, cl((t - 1.85) / 0.15))]
    : t >= 52 && t < 55
      ? [960, 227, 760, 170, 0.08]
      : t >= 55
        ? [960, 570, 640, 330, mix(1, 0.1, cl((t - 55.2) / 0.5))]
        : null
const OUT = new Path2D()
for (const r of window.OUTLINE) {
  r.forEach((p, i) => (i ? OUT.lineTo(p[0], p[1]) : OUT.moveTo(p[0], p[1])))
  OUT.closePath()
}
const INK = [24, 24, 27],
  DOT = [128, 128, 136],
  DOTD = [112, 112, 120],
  GREEND = [53, 189, 132],
  BG = [250, 250, 251],
  BGD = [14, 14, 16]
const cv = $('#c'),
  g = cv.getContext('2d')
let S = 0
// Other people's trips, for the last shot: from one real store position to another, inside the border.
const TRIPS = (() => {
  const o = [],
    far = ROOM.map((p, i) => [p, i])
      .filter(([p, i]) =>
        p !== US[i] ? 1 : Math.hypot((p[0] - LC[0]) / LA, (p[1] - LC[1]) / LB) > 1.15 && p[0] > 60 && p[1] < 1180 && !(p[0] < 560 && p[1] > 940),
      )
      .map((x) => x[0])
  let n = 0
  while (o.length < 44 && n++ < 6000) {
    const a = far[Math.floor(rnd() * far.length)],
      b = far[Math.floor(rnd() * far.length)],
      d = Math.hypot(a[0] - b[0], a[1] - b[1])
    if (d < 45 || d > 120) continue
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    if (Math.hypot((m[0] - LC[0]) / LA, (m[1] - LC[1]) / LB) < 1.1) continue
    if (o.some((q) => Math.hypot(q.b[0] - b[0], q.b[1] - b[1]) < 70)) continue
    o.push({ a, b, t: 57 + rnd() * 1.5 })
  }
  return o
})()

// ---- Trips. The dot stays put and the world rushes past it. Bad ones stop dead. The last one slows down and arrives.
const RUNS = [
  { a: 9, s: 10, e: 11, d: 5200, w: 'Closed', m: [60, 110] },
  { a: 12.5, s: 13, e: 14.5, d: 5600, w: 'Mostly furniture', m: [110, 200] },
  { a: 16, s: 16.5, e: 18, d: 6800, w: 'Cash only', m: [200, 290] },
  { a: 51, s: 52.5, e: 52.5, d: 11000, good: 1 },
]
const gone = (r, t) => {
  const p = cl((t - r.a) / (r.s - r.a))
  return r.d * (r.good ? ease.inOut(p) * 0.25 + ease.out(p) * 0.75 : 0.35 * p + 0.65 * p * p)
}
const ROAD = Array.from({ length: 150 }, () => ({ x: rnd() * 2600, y: rnd() * 1080, d: 0.25 + rnd() * 0.95 }))
function road(t, r) {
  const X = gone(r, t),
    V = t - r.a < 0.016 ? gone(r, t + 1 / 60) : X - gone(r, t - 1 / 60), // already moving on its first frame
    hitT = t - r.s,
    kick = !r.good && hitT > 0 ? -64 * Math.exp(-hitT * 7) * Math.abs(Math.cos(hitT * 13)) : 0,
    shake = !r.good && hitT > 0 ? Math.exp(-hitT * 11) * 14 * Math.sin(hitT * 70) : 0
  g.lineCap = 'round'
  for (const p of ROAD) {
    if (Math.abs(p.y - 690) < 26) continue
    const x = ((((p.x - X * p.d) % 2600) + 2600) % 2600) - 340,
      l = V * p.d * 0.9
    g.globalAlpha = 0.95 / (1 + l / 170)
    g.strokeStyle = '#6a6a74'
    g.lineWidth = 2 + p.d * 5
    g.beginPath()
    g.moveTo(x + shake, p.y)
    g.lineTo(x + l + 0.01 + shake, p.y)
    g.stroke()
  }
  const dx = 900 + kick + shake
  g.globalAlpha = 1
  g.strokeStyle = '#f7f7f8'
  g.lineWidth = 7
  g.beginPath()
  g.moveTo(Math.max(-20, 900 - X), 690)
  const low = window.MICRO?.sag?.(t) || 0 // the dot slumps after a dead end
  if (low) g.lineTo(dx - 260, 690)
  g.quadraticCurveTo(dx - (low ? 90 : 0), 690, dx, 690 + low)
  g.stroke()
  const st = cl(V / 170)
  g.fillStyle = '#fff'
  g.beginPath()
  g.ellipse(dx - st * 14, 690 + low, 26 + st * 26, 26 - st * 5, 0, 0, 7)
  g.fill()
  return { x: 930 + r.d - X + shake }
}

function paint(t, T) {
  const px = window.devicePixelRatio
  if (S !== px) {
    S = px
    cv.width = W * px
    cv.height = H * px
  }
  g.setTransform(px, 0, 0, px, 0, 0)
  g.globalAlpha = 1
  g.clearRect(0, 0, W, H)
  const run = RUNS.find((r) => T >= r.a && T < r.e)
  if (run) return road(T, run)
  if ((t >= 4 && t < 18) || (t >= 24.6 && t < 52)) return
  const cut = [18, 52].some((a) => t >= a && t < a + 0.009),
    c = cam(t, T),
    c2 = cut ? c : cam(t - 1 / 120, T - 1 / 120),
    big = cl(Math.log(c.z / Z0) / Math.log(ZH / Z0)),
    q = quiet(t),
    early = T < 4,
    sd = early || (t >= 18 && t < 25),
    fade = early ? mix(0.3, 1, cl((T - 1.95) / 0.2)) : sd ? 1 - cl((t - 24.1) / 0.35) : 1
  g.save()
  g.translate(960 - c.x * c.z, 540 - c.y * c.z)
  g.scale(c.z, c.z)
  g.lineJoin = 'round'
  g.lineWidth = mix(1.6, 3, big) / c.z
  g.strokeStyle = '#3b3b43'
  g.globalAlpha = (t < 2 ? 0.6 : t >= 52 && t < 55 ? cl((t - 52.2) / 0.4) : 1) * fade
  g.stroke(OUT)
  g.restore()
  g.lineCap = 'round'
  const at = (p, o = p) => {
    const a = [960 + (p[0] - c.x) * c.z, 540 + (p[1] - c.y) * c.z, 960 + (o[0] - c2.x) * c2.z, 540 + (o[1] - c2.y) * c2.z],
      l = Math.hypot(a[0] - a[2], a[1] - a[3])
    if (l > 170) {
      a[2] = a[0] + ((a[2] - a[0]) * 170) / l
      a[3] = a[1] + ((a[3] - a[1]) * 170) / l
    }
    return a
  }
  const groups = new Map(),
    put = (v, r, col, o) => {
      if (Math.max(v[0], v[2]) < -20 || Math.min(v[0], v[2]) > W + 20 || Math.max(v[1], v[3]) < -20 || Math.min(v[1], v[3]) > H + 20) return
      if (q) {
        const d = Math.hypot((v[0] - q[0]) / q[2], (v[1] - q[1]) / q[3])
        o *= mix(q[4], 1, ease.inOut(cl((d - 0.8) / 0.4)))
      }
      if (r < 0.1 || o < 0.02) return
      const len = Math.hypot(v[0] - v[2], v[1] - v[3])
      o *= 1 / (1 + len / (r * 9))
      const key = `${col}|${r.toFixed(1)}|${Math.round(o * 20) / 20}`
      let l = groups.get(key)
      if (!l) groups.set(key, (l = []))
      l.push(v)
    }
  const flush = () => {
    for (const [k, l] of groups) {
      const [col, r, o] = k.split('|')
      g.globalAlpha = o
      g.strokeStyle = col
      g.lineWidth = r * 2
      g.beginPath()
      for (const v of l) {
        g.moveTo(v[0], v[1])
        g.lineTo(v[2] + 0.01, v[3])
      }
      g.stroke()
    }
    groups.clear()
  }
  const ring = (t0, x, y) => {
    for (const lag of [0, 0.12]) {
      const a = t - t0 - lag
      if (a <= 0 || a > 1.2) continue
      g.globalAlpha = 0.85 * (1 - a / 1.2)
      g.strokeStyle = 'rgb(53,189,132)'
      g.lineWidth = mix(12, 1, cl(a / 1.1))
      g.beginPath()
      g.arc(x, y, a * 1250, 0, 7)
      g.stroke()
    }
  }
  if (early) {
    const me = at(SDF.center)
    for (const s of SD) {
      const v = at(s.p),
        d = Math.hypot(v[0] - me[0], v[1] - me[1]),
        x = (T - 2) * 900 - d,
        w = x > 0 ? Math.exp(-x / 170) : 0
      put(v, mix(11, 15, w), w > 0.06 ? rgb([138, 138, 148], [247, 247, 248], Math.round(cl(w * 1.2) * 8) / 8) : 'rgb(138,138,148)', fade)
    }
    flush()
    g.globalAlpha = 1
    return
  }
  if (sd) {
    let i = -1
    FILTERS.forEach((f, j) => {
      if (t >= f[1]) i = j
    })
    const a = i < 0 ? 18 : FILTERS[i][1],
      k = i < 0 ? 1 : spring(t, a, 0.22, 0.8),
      was = i > 0 ? FILTERS[i - 1][2] : () => true,
      now = i < 0 ? () => true : FILTERS[i][2],
      me = at(SDF.center)
    for (const s of [...SD].reverse()) {
      const v = at(s.p),
        d = Math.hypot(v[0] - me[0], v[1] - me[1]),
        lit = cl(((t - 18.05) * 900 - d) / 90),
        o = mix(was(s) ? 1 : 0, now(s) ? 1 : 0, k) * lit,
        inRow = EIGHT.includes(s) && t >= 24
      put(v, 6, '#5c5c66', fade)
      if (o > 0.02 && !inRow)
        put(v, mix(5, 15, o) * (1 + 0.5 * Math.exp(-((((t - 18.05) * 900 - d) / 120) ** 2)) * (t < 19.5 ? 1 : 0)), s.fill, cl(o * 1.5) * fade)
    }
    flush()
    ring(18, me[0], me[1])
    g.globalAlpha = fade
    g.fillStyle = '#0e0e10'
    g.beginPath()
    g.arc(me[0], me[1], 24, 0, 7)
    g.fill()
    g.fillStyle = '#fff'
    g.beginPath()
    g.arc(me[0], me[1], 15, 0, 7)
    g.fill()
    g.globalAlpha = 1
    return
  }
  const r0 = mix(1.95, 7, big ** 1.5),
    base = rgb(DOTD, DOTD, 0),
    lit = t < 4 ? mix(0.42, 1, cl((t - 1.95) / 0.3)) : 1
  if (t < 4 || t >= 54.9) {
    const m = parted(t),
      m2 = parted(t - 1 / 120)
    US.forEach((p, i) => {
      let w = 0
      if (t >= 2 && t < 3.6) {
        const d = Math.hypot(p[0] - MID[0], p[1] - MID[1])
        w = Math.exp(-(((d - (t - 2) * 1000) / 90) ** 2))
      }
      const e = ROOM[i],
        A = m ? [mix(p[0], e[0], m), mix(p[1], e[1], m)] : p,
        B = m2 ? [mix(p[0], e[0], m2), mix(p[1], e[1], m2)] : p
      put(at(A, B), r0 * (1 + w * 0.9), w > 0.06 ? rgb(DOTD, [247, 247, 248], Math.round(cl(w * 1.3) * 8) / 8) : base, lit)
    })
  }
  if (t >= 52 && t < 54.95)
    for (const s of SD) {
      if (s === SD[0]) continue
      const d = Math.hypot(s.p[0] - HERO[0], s.p[1] - HERO[1]) * ZH,
        x = (t - 52) * 1250 - d,
        k = cl(x / 160),
        w = x > 0 ? Math.exp(-x / 260) : 0
      if (k) put(at(s.p), 7 * (1 + w), w > 0.06 ? rgb(DOTD, GREEND, Math.round(cl(w) * 8) / 8) : base, k * 0.95)
    }
  flush()
  if (t >= 52 && t < 53.4) ring(52, 960, 540)
  if (t > 57)
    for (const r of TRIPS) {
      const k = ease.inOut(cl((t - r.t) / 0.75))
      if (!k) continue
      const a = at(r.a),
        b = at(r.b),
        x = mix(a[0], b[0], k),
        y = mix(a[1], b[1], k),
        done = cl((t - r.t - 0.7) / 0.12)
      g.globalAlpha = mix(0.95, 0.4, cl((t - r.t - 0.9) / 0.6))
      g.strokeStyle = '#f7f7f8'
      g.lineWidth = 2.5
      g.beginPath()
      g.moveTo(a[0], a[1])
      g.lineTo(x, y)
      g.stroke()
      g.globalAlpha = 1
      g.fillStyle = done > 0.5 ? '#35bd84' : '#fff'
      g.beginPath()
      g.arc(x, y, mix(5, 9, done) + 5 * Math.sin(Math.PI * cl((t - r.t - 0.7) / 0.35)), 0, 7)
      g.fill()
    }
  g.globalAlpha = 1
}
const hit = (t, a, from = 1.16, r = 0.32) => mix(from, 1, spring(t, a, r)) // lands on the beat
const clock = (m) => {
  m = Math.round(m / 5) * 5
  const h = Math.floor(m / 60)
  return `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

// Tight tracking and side bearings pull big words off centre. These put the ink itself on the middle line.
const INKX = { 'So you google it': -7.5, Closed: -2.8, 'Mostly furniture': -8.5, 'Cash only': -9.9, '3 miles away': -9.3, 'No ads': -18.9, 'No featured listings': -7.3 }
const slam = (id, on, text, t, a, { max = 420, w = 1640, y = 540, base, em = 0.54, from = 1.25, r = 0.26 } = {}) => {
  const e = show(id, on)
  if (!e) return
  const s = Math.min(max, w / (text.length * em))
  e.textContent = text
  e.style.fontSize = s + 'px'
  const dx = INKX[text] || 0
  e.style.left = dx + 'px'
  e.style.top = (base ? base - s * 0.858 : y - s * 0.506) + 'px'
  e.style.transformOrigin = `${960 - dx}px ${s * 0.506}px`
  e.style.transform = `scale(${hit(t, a, from, r)})`
  return e
}

// How far the ink of each leading digit sits from its box, in ems of the big number, so digits start on the margin.
const DIGIT = [0.035, 0.088, 0.051, 0.039, 0.026, 0.04, 0.045, 0.055, 0.023, 0.043]

const aft = (m, y) => {
  const k = cl((m - 60) / 300)
  $('#aft').style.top = y + 'px'
  $('#aft i').style.width = (1 - k) * 100 + '%'
  return 160 + 1600 * k
}
piece(({ t: T }) => {
  window.TRANS?.clear?.()
  const t = was(T)
  const white = (T >= 4 && T < 9) || (T >= 11 && T < 12.5) || (T >= 14.5 && T < 16),
    root = document.documentElement.style
  root.setProperty('--bg', white ? '#fff' : 'rgb(14,14,16)')
  root.setProperty('--ink', white ? '#18181b' : '#f7f7f8')
  root.setProperty('--muted', '#a9a9b2')
  const road = paint(t, T),
    u = $('#aft u').style
  // 0-4 What they want, and what they are up against
  line('#o1', t, -0.3, 1.9, { gap: 0.07 })
  // 4-8 The old way, and back to it before each guess
  {
    const page = T >= 5.18 && T < 9 ? 0 : T >= 10.6 && T < 12.5 ? 1 : T >= 14.1 && T < 16 ? 2 : -1, // starts early so trans.js can open it
      on = page >= 0
    show('#goo', on)
    show('#gdot', on)
    if (on) {
      // Every dead end sends them back to the same box, with a few more words.
      const Q = ['near me', 'open now', 'with clothes'],
        st = [5.5, 11, 14.5][page],
        end = [9, 12.5, 16][page],
        tap = end - 0.42,
        pick = page ? 2 : 4,
        base = 'thrift stores '
      const full = base + Q[page],
        x = cl((T - st - (page ? 0.12 : 0.1)) / (page ? 0.4 : 0.85))
      $('#gq').textContent = page
        ? x
          ? base + Q[page].slice(0, Math.ceil(Q[page].length * x))
          : base + Q[page - 1]
        : full.slice(0, Math.round(full.length * x))
      const scroll = page ? 0 : mix(mix(0, 1500, ease.inOut(cl((T - 7.35) / 0.65))), 720, ease.inOut(cl((T - 7.95) / 0.5))),
        fresh = page ? st + 0.5 : 6.45
      $('#glist').style.transform = `translateY(${-scroll}px)`
      ;[...$('#glist').children].forEach((e, i) => {
        const k = page && T < fresh ? 1 : spring(T, fresh + i * (page ? 0.03 : 0.07), 0.3)
        e.style.opacity = page && T < fresh ? 1 - cl((T - st - 0.12) / 0.12) : cl(k * 1.5)
        e.style.transform = `translateY(${(1 - k) * (page ? 60 : 130)}px)`
        const p = i === pick ? cl((T - tap) / 0.06) : 0
        e.style.background = p ? '#eef1f6' : 'none'
        e.style.boxShadow = p ? '0 0 0 26px #eef1f6' : 'none'
        e.style.borderRadius = '16px'
      })
      const ry = 240 + GY(pick) - scroll + 95,
        z = ease.in(cl((T - (end - 0.28)) / 0.28))
      $('#goo').style.transformOrigin = `700px ${ry}px`
      $('#goo').style.transform = `scale(${1 + 2.2 * z})`
      const go = spring(T, tap - 0.45, 0.36),
        pr = 1 - 0.35 * cl((T - tap) / 0.05) * (1 - spring(T, tap + 0.06, 0.2)),
        e = $('#gdot')
      e.style.transform = `translate(${mix(1500, 900, go) - 28}px,${mix(1000, ry, go) - 28}px) scale(${pr * (1 + z * 0.6)})`
      e.style.opacity = cl((T - tap + 0.5) / 0.12)
    } else if (show('#gdot', t >= 15.8 && t < 16.16)) {
      const k = spring(t, 15.8, 0.3),
        e = $('#gdot')
      e.style.opacity = 1
      e.style.transform = `translate(${mix(1600, 303, k) - 28}px,${mix(886, 540, k) - 28}px) scale(${mix(0.79, 0.3, k)},${mix(0.79, 1.6, k)})`
    }
    $('#gdot').style.background = t < 14 ? '#18181b' : '#fff'
    $('#gdot').style.boxShadow = t < 14 ? '' : 'none'
  }
  // 8-14 Three guesses
  {
    const r = RUNS.find((r) => !r.good && T >= r.a && T < r.e),
      on = !!r
    show('#wall2', on)
    if (on) {
      $('#wall2').style.left = '0px'
      $('#wall2').style.transform = `translateX(${Math.min(2400, road.x)}px)`
      $('#wall2').style.background = '#3a3a41'
    }
    const clockOn = on || (t >= 0 && t < 2) || (t >= 14 && t < 16.2)
    show('#aft', clockOn)
    show('#clk', clockOn && t < 14)
    if (clockOn) {
      let m = 60
      if (on) m = mix(r.m[0], r.m[1], ease.inOut(cl((T - r.a) / (r.s - r.a))))
      if (T >= 17.4) m = mix(290, 330, cl((T - 17.4) / 0.5))
      const x = aft(m, t < 2 ? 660 : t >= 14 ? 880 : 986)
      $('#clk').textContent = clock(m + 720)
      $('#clk').style.top = (t < 2 ? 704.3 : 888.7) + 'px'
      $('#clk').style.left = 160 - [0, 6.3, 3.3, 2.7, 2, 3][$('#clk').textContent[0]] + 'px'
      $('#aft').style.opacity = $('#clk').style.opacity = t < 2 ? cl((t + 0.2) / 0.2) * (1 - cl((t - 1.85) / 0.15)) : 1
      u.left = x - 160 + 'px'
      u.opacity = t < 2 || (t >= 14 && t < 15.8) ? 1 : 0
    }
  }
  // 14-16 Nothing but the time
  {
    const e = show('#five', t >= 14 && t < 15.1)
    if (e) {
      const o = cl((t - 14.92) / 0.16)
      e.style.transform = `scale(${1 + 0.02 * (t - 14)})`
      e.style.opacity = 1 - o
      e.style.filter = o ? `blur(${o * 18}px)` : 'none'
    }
    if (t >= 14 && t < 16.2) $('#aft').style.opacity = 1 - cl((t - 15.9) / 0.25)
  }
  line('#one', t, 15.05, 17.55, { gap: 0.08, r: 0.5 })
  {
    const e = show('#site', t >= 16.1 && t < 17.75)
    if (e) e.style.opacity = cl((t - 16.1) / 0.25) * (1 - cl((t - 17.55) / 0.15))
  }
  // 18-24 The same dots, now told apart
  {
    const pre = T >= 2 && T < 4,
      on = pre || (t >= 18 && t < 24.5)
    let i = -1
    FILTERS.forEach((f, j) => {
      if (t >= f[1]) i = j
    })
    const o = pre ? 1 - cl((T - 3.55) / 0.3) : 1 - cl((t - 24.05) / 0.2),
      N = (j) => (j < 0 ? 117 : SD.filter(FILTERS[j][2]).length)
    show('#f1', on)
    show('#f2', on)
    show('#pill', on && i >= 0)
    if (on) {
      const a = i < 0 ? 18 : FILTERS[i][1]
      $('#f1').textContent = i < 0 ? 117 : Math.round(mix(N(i - 1), N(i), ease.out(cl((t - a) / 0.22))))
      $('#f1').style.left = 160 - DIGIT[$('#f1').textContent[0]] * 440 + 'px'
      $('#f1').style.transformOrigin = '0 50%'
      $('#f1').style.transform = `scale(${i < 0 ? hit(t, pre ? 2 : 18, 1.25) : 1})`
      $('#f1').style.opacity = $('#f2').style.opacity = $('#pill').style.opacity = o
      $('#f2').textContent = i < 0 ? 'stores within 15 miles' : 'of 117 stores'
      if (i >= 0) {
        $('#pt').textContent = FILTERS[Math.max(0, i - 1)][0]
        const W0 = $('#pt').offsetWidth + 112
        $('#pt').textContent = FILTERS[i][0]
        const W1 = $('#pt').offsetWidth + 112,
          k = spring(t, a, 0.24)
        $('#pill').style.width = mix(i ? W0 : 160, W1, k) + 'px'
        $('#pill').style.transform = `scale(${i ? 1 - 0.05 * Math.exp(-(((t - a) / 0.05) ** 2)) : mix(0.7, 1, k)})`
        $('#pill').style.transformOrigin = '0 50%'
        $('#pt').style.left = 56 - [2.7, 3.9, 1.6, 2.1][i] + 'px'
        $('#pt').style.opacity = cl((t - a + 0.05) / 0.08)
      }
    }
  }
  // 24-28 Eight rows, and what tries to jump the queue
  {
    const on = t >= 24 && t < 28,
      c = cam(Math.min(t, 24.5))
    show('#rows', on)
    if (on) {
      const sh = (j) => {
          const a = 26 + j,
            inn = spring(t, a - 0.02, 0.2),
            out = ease.in(cl((t - a - 0.36) / 0.12))
          return 240 * inn * (1 - out)
        },
        push = t >= 26 && t < 27 ? sh(0) : t >= 27 ? sh(1) : 0,
        dim = Math.max(t >= 26.5 && t < 27 ? 1 : 0, t >= 27.5 ? 1 : 0)
      EIGHT.forEach((s, i) => {
        const e = $('#rows').children[i],
          k = spring(t, 24 + i * 0.045, 0.42, 0.85),
          sx = 960 + (s.p[0] - c.x) * c.z,
          sy = 540 + (s.p[1] - c.y) * c.z,
          b = e.children[0]
        e.style.transform = `translate(${(sx - 212) * (1 - k)}px,${mix(sy - 52, RY(i) + push, k)}px)`
        b.style.transform = `scale(${mix(0.29, 1, cl(k))})`
        b.style.borderRadius = mix(52, 28, cl(k)) + 'px'
        b.style.color = k < 0.5 ? 'transparent' : scoreFill(s.raw)[1]
        for (const x of [e.children[1], e.children[2]]) x.style.opacity = cl((t - 24.3 - i * 0.045) / 0.2)
        e.style.opacity = dim ? 0.1 : 1 - cl((RY(i) + push - RY(7)) / 70) // an ad takes two places, so the last two rows drop off
      })
    }
    const j = t < 27 ? 0 : 1,
      a = 26 + j,
      e = show('#ad', t >= 26 && t < 28 && t < a + 0.495)
    if (e) {
      const cr = ease.in(cl((t - a - 0.36) / 0.13)),
        k = spring(t, a - 0.02, 0.2)
      e.firstChild.textContent = ['Sponsored', 'Featured'][j]
      e.style.top = RY(0) + 'px'
      e.style.height = '224px'
      e.style.transformOrigin = '50% 0'
      e.style.transform = `translateX(${(1 - k) * -1500}px) scaleY(${mix(1, 0.02, cr)})`
    }
    const nn = (t >= 26.5 && t < 27) || (t >= 27.5 && t < 28)
    slam('#n1', nn, t < 27 ? 'No ads' : 'No featured listings', t, t < 27 ? 26.5 : 27.5, { max: 460, w: 1700, em: 0.5, from: 1.18 })
    if (show('#pay', t >= 28 && t < 30)) {
      const k = spring(t, 28, 0.28)
      $('#pay').style.transform = `scale(${mix(1.14, 1, k) * (1 + 0.02 * (t - 28))})`
    }
  }
  // 30-38 Ten parts, a breath, and the number
  {
    const on = T >= 32.6 && T < 38 // shown from 32.86 by trans.js
    show('#chart', on)
    if (on) {
      // Close on the first bar, ride along as it fills, then pull back to all ten.
      const out = ease.inOut(cl((T - 34.45) / 1.05)),
        ride = ease.inOut(cl((T - 33.35) / 0.95)),
        Z = mix(2.55, 1, out) * (1 + 0.012 * cl((T - 35.5) / 2)),
        fx = mix(mix(520, 1428, ride), 960, out),
        fy = mix(325, 540, out),
        e = T - 37.42
      $('#chart').style.transform = `translate(${960 - fx * Z}px,${540 - fy * Z}px) scale(${Z})`
      $('#chart h3').style.opacity = cl((T - 34.9) / 0.35) * (1 - cl(e / 0.15))
      ;[...$('#chart').querySelectorAll('.cr')].forEach((r, i) => {
        const k = i ? spring(T, i === 1 ? 34.2 : 34.55 + i * 0.07, 0.55) : ride,
          [n, b, p] = r.children,
          c = spring(T, 37.45 + i * 0.012, 0.42),
          y = CY(i) + 38,
          w = (680 * PTS[i]) / PARTS[i][1]
        n.style.opacity = p.style.opacity = (i ? mix(0.45, 1, cl(k)) : cl((T - 32.95) / 0.15)) * (1 - cl(e / 0.15))
        b.style.background = `rgb(255 255 255/${0.1 * (1 - cl(e / 0.15))})`
        const f = b.firstChild
        f.style.background = i === 5 ? rgb([107, 107, 117], [0, 147, 84], cl(c * 1.5)) : '#009354'
        const W = mix(Math.max(0, w * k), 120, c),
          h = mix(30, 120, c)
        f.style.width = W + 'px'
        f.style.height = h + 'px'
        f.style.borderRadius = mix(15, 34, c) + 'px'
        f.style.transform = `translate(${mix(0, 900 - 850, c)}px,${mix(0, 540 - 60 - (y - 15), c)}px)`
        p.firstChild.textContent = Math.round(PTS[i] * cl(k))
      })
    }
    const q = show('#green', T >= 37.9 && t < 38)
    if (q) {
      const k = 1,
        x = spring(t, 35.97, 0.26),
        w = mix(mix(1680, 120, k), 2000, x),
        h = mix(mix(64, 120, k), 1160, x),
        cy = mix(mix(932, 540, k), 540, x)
      q.style.width = w + 'px'
      q.style.height = h + 'px'
      q.style.borderRadius = mix(mix(14, 34, k), 0, cl(x)) + 'px'
      q.style.transform = `translate(${960 - w / 2}px,${cy - h / 2}px)`
    }
    const n = show('#d1', t >= 36 && t < 38)
    if (n) {
      n.textContent = 91
      n.style.transform = `scale(${hit(t, 36, 0.55, 0.36) * (1 + 0.03 * (t - 36))})`
      n.style.transformOrigin = '960px 380px'
    }
  }
  // 38-44 Who says so
  {
    const c = ease.in(cl((t - 39) / 0.25))
    for (const [id, a, d] of [
      ['#g1', 38, -1],
      ['#g2', 38.25, 1],
    ]) {
      const e = show(id, t >= a && t < 39.25)
      if (e) {
        e.style.transform = `translateX(${-d * c * 480 + d * (1 - spring(t, a, 0.28)) * 300}px) scale(${1 - 0.25 * c})`
        e.style.filter = c ? `blur(${c * 14}px)` : 'none'
        e.style.opacity = 1 - c * 0.4
      }
    }
    const e = show('#g3', t >= 39.25 && t < 40.7)
    if (e) {
      const o = cl((t - 40.48) / 0.2)
      e.style.transform = `scale(${hit(t, 39.25, 0.6, 0.32) * (1 + 0.15 * o)})`
      e.style.opacity = 1 - o
      e.style.filter = o ? `blur(${o * 20}px)` : 'none'
    }
    line('#sum', t, 40.55, 43.75, { gap: 0.03, r: 0.4 })
  }
  // 44-46 The same words as the third bad trip, this time before leaving
  {
    const on = t >= 44 && t < 46
    show('#dress', on && t >= 45)
    if (show('#cash', on)) {
      const [B, C, O] = $('#cash').children,
        k = spring(t, 45, 0.36),
        sw = t >= 45
      C.textContent = sw ? 'cash' : 'Cash'
      const sp = 55.8,
        wb = B.offsetWidth,
        wc = C.offsetWidth,
        wo = O.offsetWidth,
        x0 = 950.3 - (wc + sp + wo) / 2,
        x1 = 951.8 - (wb + sp + wc) / 2,
        cx = mix(x0, x1 + wb + sp, k)
      C.style.transform = `translateX(${cx}px)`
      O.style.transform = `translateX(${cx + wc + sp + k * 240}px)`
      O.style.opacity = 1 - cl((t - 45) / 0.12)
      B.style.transform = `translateX(${cx - wb - sp - (1 - k) * 240}px)`
      B.style.opacity = sw ? cl((t - 45) / 0.15) : 0
      B.style.color = '#35bd84'
    }
    if (on) $('#dress').style.opacity = cl((t - 45.2) / 0.2)
  }
  // 26-30 Local shops pull ahead
  if (show('#tick', t >= 45.66 && T < 51)) {
    const p = t - 46,
      go = ease.out(cl(p / 0.9)) * 520 + p * 120,
      q = ease.inOut(cl((t - 47.2) / 0.35))
    chains.forEach((_, i) => {
      const e = $('#k' + i)
      e.style.transform = `translateX(${i % 2 ? -1100 + go * 1.25 + ease.out(cl((t - 47.2) / 1.2)) * 700 : 40 - go}px)`
      e.style.opacity = mix(1, i % 2 ? 0.16 : 0.1, q)
    })
    $('#tick').style.transform = `rotate(-6deg) scale(${mix(1.25, 1, spring(t, 46, 0.5))})`
  }
  line('#loc', t, 47.2, 0, { gap: 0.07, r: 0.36 })
  if (T >= 51) show('#loc', false)
  // 50-52 The last trip starts like the bad ones
  {
    const last = T >= 51 && T < 52.76, // the words leave after the shop arrives, in trans.js
      ask = T >= 4 && T < 5.5,
      r = RUNS.find((r) => !r.good && T >= r.s && T < r.e),
      e = slam(
        '#w1',
        last || ask || !!r,
        last ? '3 miles away' : ask ? 'So you google it' : r ? r.w : ' ',
        T,
        last ? 51 : ask ? 4 : r ? r.s : 0,
        ask ? { max: 300, w: 1640, em: 0.47, from: 1.2 } : { max: 300, w: 1640, base: 413.4, em: 0.5, from: last ? 1.12 : 1.22 },
      )
    if (e) e.style.color = ask ? '#18181b' : '#f7f7f8'
    if (last && T < 52.5) {
      show('#wall2', true)
      $('#wall2').style.transform = `translateX(${Math.min(2400, road.x)}px)`
      $('#wall2').style.background = rgb([58, 58, 65], GREEND, cl((T - 52.2) / 0.25))
    }
  }
  // 16-18.0 Silence and five keys
  {
    const e = show('#field', t >= 16.0 && t < 18.02)
    if (e) {
      const n = Math.max(0, Math.min(5, Math.floor((t - 16.25) / 0.25) + 1)),
        i = spring(t, 16.0, 0.4),
        press = cl((t - 17.5) / 0.1) * (1 - spring(t, 17.64, 0.2)),
        shut = ease.in(cl((t - 17.68) / 0.3)),
        w = mix(1536, 26, shut),
        h = mix(300, 26, shut)
      $('#zip').textContent = '92104'.slice(0, n)
      $('#caret').style.left = 104 + (n ? $('#zip').offsetWidth + 10 : 0) + 'px'
      $('#caret').style.opacity = t < 17.5 ? 1 : 0
      $('#go').style.transform = `scale(${1 - 0.12 * press})`
      e.style.width = w + 'px'
      e.style.height = h + 'px'
      e.style.borderRadius = mix(78, 13, shut) + 'px'
      e.style.background = rgb([32, 32, 35], GREEND, cl(shut * 1.5))
      e.style.borderColor = shut > 0.3 ? 'transparent' : '#38383d'
      for (const c of e.children) if (c.id !== 'caret') c.style.opacity = 1 - cl(shut * 5)
      e.style.transform = `translate(${960 - w / 2}px,${540 - h / 2}px) scale(${mix(0.9, 1, i) * (1 + 0.05 * cl((t - 16.0) / 1.7))})`
      e.style.opacity = cl((t - 16.0) / 0.12)
    }
  }
  // 18-21 One store. 21 on, the logo
  line('#h1', t, 52.7, 54.85, { gap: 0.06, r: 0.4 })
  {
    const k = spring(t, 52.0, 0.5, 0.76),
      m = spring(t, 55.0, 0.55),
      e = $('#hero'),
      w = mix(mix(26, 1140, k), 168, m),
      h = mix(mix(26, 472, k), 168, m),
      lx = spring(t, 55.5, 0.6),
      cx = mix(960, 672, lx),
      cy = mix(mix(540, 660, cl(k)), 480, m)
    e.style.width = w + 'px'
    e.style.height = h + 'px'
    e.style.borderRadius = mix(mix(13, 50, cl(k)), 42, cl(m)) + 'px'
    e.style.background = t < 55.0 ? rgb(GREEND, [32, 32, 35], cl((k - 0.05) / 0.45)) : rgb([32, 32, 35], [247, 247, 248], cl(m * 1.3 - 0.2))
    e.style.boxShadow = `0 0 0 2px rgb(255 255 255/${0.12 * cl(k) * (1 - cl(m))}),0 70px 130px -30px rgb(0 0 0/${0.8 * (1 - cl(m))})`
    const calm = 1 - cl(m)
    show('#hero', t >= 52.0)
    e.style.transform = `translate(${cx - w / 2}px,${cy - h / 2}px) rotateX(${mix(38, 5, spring(t, 52.0, 0.9)) * calm}deg) rotateY(${(mix(-20, -7, spring(t, 52.0, 0.9)) + cl((t - 52.0) / 4) * 13) * calm}deg)`
    const inn = $('#hero .in')
    inn.style.opacity = cl((t - 52.08) / 0.2) * (1 - cl((t - 55.0) / 0.14))
    inn.style.transform = `scale(${Math.min(1.12, w / 1040)})`
    inn.style.filter = t < 52.4 ? `blur(${12 * (1 - cl((t - 52.08) / 0.25))}px)` : 'none'
    $('#s94').textContent = 91
    const P = (h) => ((h - 6) / 17) * 100
    $('#hb1').style.cssText = `background:rgb(53 189 132/.35);left:${P(9)}%;right:${100 - P(21)}%`
    $('#hbn').style.left = P(17.5) + '%'
    $('#hb2').style.cssText = `background:#35bd84;left:${P(17.5)}%;right:${100 - mix(P(17.5), P(21), spring(t, 52.5, 0.7))}%`
    $('#mark').style.opacity = cl((t - 55.15) / 0.16)
    $('#mark').style.transform = `scale(${mix(0.5, 1, spring(t, 55.12, 0.4))})`
    $('#mark').style.visibility = t > 55.0 ? 'visible' : 'hidden'
    place('#wclip', { x: cx + 124, y: 394, o: cl((t - 55.5) / 0.15) })
    $('#word').style.transform = `translateX(${(1 - spring(t, 55.5, 0.6)) * -560}px)`
    $('#word').style.filter = t < 56.3 ? `blur(${(1 - cl(spring(t, 55.5, 0.45))) * 14}px)` : 'none'
  }
  line('#l8', t, 56, 0)
  line('#l9', t, 56.5, 0)
  // Two layers on top, each in its own file. They run last, so they can adjust anything drawn above.
  window.TRANS?.(T, t)
  window.MICRO?.(T, t)
})
