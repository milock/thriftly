// Transitions between beats. Called last on every frame with T (film seconds) and t (older cut clock).
// One idea per cut. Each block below owns about the last .35 s of one beat and the first .35 s of the next, and nothing else.
// Frames are drawn in any order, so the reset at the top clears everything film.js does not set itself on each frame.
window.TRANS = (() => {
  const P = (T, a, b) => cl((T - a) / (b - a)),
    inn = (T, a, b) => T >= a && T < b
  const FIELD = 1536 // the search field's width in film.js, before its push in
  let ui
  const make = () => {
    // Overlay, in drawing order: the dark "door", the travelling score tile, a canvas for the dot.
    const box = document.createElement('div')
    box.innerHTML = `<div id="x-door" style="position:absolute;left:0;top:0;background:rgb(14,14,16)"></div>
<div id="x-tile" class="num" style="position:absolute;left:0;top:0;display:grid;place-items:center;font-size:50px;font-weight:600;letter-spacing:-.045em;overflow:hidden">91</div>
<canvas id="x-dot"></canvas>
<svg width="0" height="0" style="position:absolute">${['a', 'b'].map((n) => `<filter id="x-${n}" x="-20%" y="-60%" width="140%" height="220%" color-interpolation-filters="sRGB"><feGaussianBlur/></filter>`).join('')}</svg>`
    document.body.append(box)
    const c = $('#x-dot')
    ui = { box, door: $('#x-door'), tile: $('#x-tile'), c, x: c.getContext('2d') }
  }
  // Motion blur along one axis. v is the distance covered in one 60 fps frame.
  const smear = (e, f, vx, vy = 0) => {
    const sx = Math.min(60, Math.abs(vx) * 0.22),
      sy = Math.min(60, Math.abs(vy) * 0.22)
    if (sx + sy < 0.8) return (e.style.filter = 'none')
    $(`#x-${f} feGaussianBlur`).setAttribute('stdDeviation', `${sx.toFixed(2)} ${sy.toFixed(2)}`)
    e.style.filter = `url(#x-${f})`
  }
  const ink = () => {
    const { c, x } = ui,
      px = window.devicePixelRatio
    if (c.width !== Math.round(W * px)) {
      c.width = Math.round(W * px)
      c.height = Math.round(H * px)
    }
    x.setTransform(px, 0, 0, px, 0, 0)
    x.clearRect(0, 0, W, H)
    c.style.visibility = 'visible'
    return x
  }
  // The person. Stretches along its path the way the dot on the road does.
  const dot = (at, T, r, color = '#fff') => {
    const x = ink(),
      [a, b] = at(T),
      [c, d] = at(T - 1 / 60),
      v = Math.hypot(a - c, b - d),
      st = cl(v / 170)
    x.fillStyle = color
    x.beginPath()
    x.ellipse(a, b, r * (1 + st), r * (1 - st * 0.2), Math.atan2(b - d, a - c), 0, 7)
    x.fill()
    return x
  }
  const curve = (a, b, c, k) => [0, 1].map((i) => mix(mix(a[i], b[i], k), mix(b[i], c[i], k), k))
  // Layout boxes, free of any transform in flight.
  const mid = (e) => {
    const r = e.getBoundingClientRect()
    return [r.left + r.width / 2, r.top + r.height / 2]
  }
  const wide = (e) => {
    const was = e.style.transform,
      r = document.createRange()
    e.style.transform = 'none'
    r.selectNodeContents(e)
    const w = r.getBoundingClientRect().width
    e.style.transform = was
    return w
  }
  const me = (T) => {
    const c = cam(was(T), T)
    return [960 + (SDF.center[0] - c.x) * c.z, 540 + (SDF.center[1] - c.y) * c.z]
  }
  const rect = (e, [x, y, w, h, r]) => {
    e.style.width = w + 'px'
    e.style.height = h + 'px'
    e.style.borderRadius = r + 'px'
    e.style.transform = `translate(${x}px,${y}px)`
  }
  const between = (a, b, k) => a.map((v, i) => mix(v, b[i], k))
  const CLEAR = {
    '#o1': ['transform'],
    '#clk': ['transform'],
    '#aft i': ['right'],
    '#aft u': ['transform'], // micro.js sets it afterwards
    '#goo': ['clipPath', 'zIndex'],
    '#gq': ['opacity'],
    '#gbar': ['width', 'overflow', 'transform', 'transformOrigin'],
    '#w1': ['filter', 'fontWeight', 'letterSpacing'],
    '#wall2': ['top', 'width', 'height', 'borderRadius'],
    '#five': ['letterSpacing', 'fontWeight', 'transformOrigin'],
    '#n1': ['filter'],
    '#rows': ['transform'],
    '#green': ['zIndex'],
    '#d1': ['zIndex'],
    '#g1': ['zIndex'],
    '#sum': ['transform', 'transformOrigin'],
    '#cash': ['transform', 'filter'],
    '#dress': ['transform'],
    '#tick': ['filter'],
    '#loc': ['transform'],
  }

  // Runs before film.js draws, because film.js measures words that these styles would change.
  const clear = () => {
    if (!ui) {
      make()
      ui.rest = Object.entries(CLEAR).flatMap(([id, ps]) => ps.map((p) => [$(id).style, p, $(id).style[p]]))
    }
    for (const [s, p, v] of ui.rest) s[p] = v
    document.querySelectorAll('#tick>div').forEach((e) => (e.style.left = ''))
    document.querySelectorAll('.cr').forEach((e) => (e.style.transform = e.firstChild.style.transform = ''))
    $('.cr div').style.visibility = $('.cr div').style.clipPath = ''
    for (const e of $('#cash').children) e.style.fontSize = e.style.fontWeight = e.style.letterSpacing = e.style.transformOrigin = ''
    $('#sum').querySelectorAll('span').forEach((e) => (e.style.clipPath = e.style.visibility = ''))
    $('#five').textContent = '5:30 PM'
    for (const art of $('#wall2').children) art.style.opacity = ''
    ui.door.style.visibility = ui.tile.style.visibility = ui.c.style.visibility = 'hidden'
  }

  const draw = (T, t) => {
    if (!ui) clear()
    // 2.0 The afternoon draws in to the dot, and the dot jumps onto the map. Landing there is what lights the stores.
    if (inn(T, 1.56, 2.4)) {
      const go = 1.76,
        pull = ease.inOut(P(T, 1.56, go)),
        from = mid($('#aft u')),
        to = me(2),
        at = (T) => (T >= 2 ? me(T) : curve(from, [820, 900], to, ease.in(P(T, go, 2)) * 0.6 + P(T, go, 2) * 0.4))
      if (T < 2) {
        $('#aft i').style.width = (1 - pull) * 100 + '%'
        $('#aft i').style.right = pull * 100 + '%'
        $('#aft').style.opacity = 1 - P(T, go - 0.06, go + 0.04)
        // the push off sends the words the other way
        const x = (T) => -2100 * ease.in(P(T, go - 0.04, 1.99)),
          e = $('#o1')
        e.style.visibility = T < 1.99 ? 'visible' : 'hidden'
        e.style.opacity = 1
        e.style.transform = `translateX(${x(T)}px)`
        smear(e, 'a', x(T) - x(T - 1 / 60))
        $('#clk').style.opacity = 1
        $('#clk').style.transform = `translateX(${x(T) * 0.5}px)`
      } else $('#o1').style.visibility = 'hidden'
      if (T >= go - 0.06) dot(T < 2 ? at : () => to, T, T < 2 ? 22 : 22 * (1 - spring(T, 2.03, 0.28)) * (1 + 0.5 * Math.exp(-(T - 2) * 24)))
    }

    // 4.0 The same dot opens into the white page.
    if (inn(T, 3.6, 4)) {
      const k = P(T, 3.68, 4)
      dot(k ? () => me(T) : me, T, 18 * spring(T, 3.6, 0.16) + 1150 * k ** 2.6)
    }

    // 5.5 The sentence drops into the search box as what was typed, and is deleted to type the real thing.
    if (inn(T, 5.18, 5.5)) {
      const e = $('#w1'),
        b = $('#gbar'),
        full = b.offsetWidth,
        size = parseFloat(e.style.fontSize),
        s1 = 66 / size,
        k = ease.inOut(P(T, 5.18, 5.48)),
        open = spring(T, 5.24, 0.24),
        left = $('#gq').offsetLeft + b.offsetLeft + 3,
        cy = b.offsetTop + b.offsetHeight / 2
      // by the time it lands it has the box's own weight and spacing
      e.style.fontWeight = mix(650, 450, k)
      e.style.letterSpacing = mix(parseFloat(e.style.letterSpacing), -0.02, k) + 'em'
      const w = wide(e),
        s = mix(1, s1, k)
      if (T >= 5.24) {
        b.style.width = mix(136, full, open) + 'px'
        b.style.overflow = 'hidden'
        b.style.transform = `scale(${mix(0.3, 1, cl(open * 2))})`
        b.style.transformOrigin = '68px 50%'
      } else $('#goo').style.visibility = 'hidden'
      e.style.color = '#18181b'
      e.style.transform = `translate(${k * (left + (w * s1) / 2 - 960 - parseFloat(e.style.left) * s)}px,${k * (cy - 540)}px) scale(${s})`
    }
    if (inn(T, 5.5, 5.6)) $('#gq').textContent = 'So you google it'.slice(0, Math.ceil(16 * (1 - P(T, 5.5, 5.6))))

    // 9, 12.5, 16 The tap: the dot turns into the row, the row opens into the night, and the dot is already on the road.
    for (const [end, n] of [
      [9, 4],
      [12.5, 2],
      [16, 2],
    ]) {
      if (inn(T, end - 0.28, end)) {
        const p = P(T, end - 0.28, end),
          ry = parseFloat($('#goo').style.transformOrigin.split(' ')[1]),
          a = ease.settle(cl(p / 0.62)),
          b = ease.in(cl((p - 0.36) / 0.62)),
          row = $('#glist').children[n].getBoundingClientRect(),
          z = row.width / $('#glist').children[n].offsetWidth,
          w = mix(mix(56, row.width + 52 * z, a), 2100, b),
          h = mix(mix(56, row.height + 52 * z, a), 1340, b),
          cx = mix(mix(900, row.left + row.width / 2, a), 960, b),
          cy = mix(mix(ry, row.top + row.height / 2, a), 540, b)
        $('#gdot').style.visibility = 'hidden'
        ui.door.style.visibility = 'visible'
        rect(ui.door, [cx - w / 2, cy - h / 2, w, h, mix(mix(28, 42 * z, a), 70, b)])
        dot((T) => [900, mix(ry, 690, ease.inOut(P(T, end - 0.2, end)))], T, 26 * spring(T, end - 0.28, 0.2))
      }
      if (inn(T, end, end + 0.4)) {
        const y = (1 - spring(T, end - 0.03, 0.28)) * 130
        $('#clk').style.transform = `translateY(${y}px)`
        $('#aft').style.top = parseFloat($('#aft').style.top) + y + 'px'
      }
    }

    // 11, 14.5 Dead end: the shop that was no good flies back up to be the search box, and shoves its own verdict off the top.
    for (const st of [11, 14.5]) {
      if (!inn(T, st - 0.4, st)) continue
      const e = $('#wall2'),
        b = $('#gbar'),
        from = [parseFloat(e.style.transform.slice(11)), e.offsetTop, 280, 368, 44],
        bar = [b.offsetLeft, b.offsetTop, b.offsetWidth, b.offsetHeight, 68],
        up = (T) => spring(T, st - 0.35, 0.28),
        k = up(T),
        now = between(from, bar, k),
        full = ease.in(P(T, st - 0.15, st)),
        [x, y, w, h, r] = between(now, [0, 0, W, H, 0], full),
        text = $('#w1'),
        size = parseFloat(text.style.fontSize),
        foot = text.offsetTop + size * 0.858,
        lift = (T) => Math.min(0, mix(from[1], bar[1], up(T)) - 20 - foot) * 1.7
      e.style.top = e.style.left = '0px'
      for (const art of e.children) art.style.opacity = 1 - cl(k / 0.35)
      rect(e, now)
      e.style.background = rgb([58, 58, 65], [255, 255, 255], cl((k - 0.3) / 0.55))
      text.style.transform = `translateY(${lift(T)}px)`
      smear(text, 'a', 0, lift(T) - lift(T - 1 / 60))
      const page = $('#goo')
      page.style.visibility = k > 0.85 ? 'visible' : 'hidden'
      page.style.zIndex = 5
      // the page rides with the block, so the box is already where it will be typed in
      const dx = now[0] - bar[0],
        dy = now[1] - bar[1]
      page.style.transform = `translate(${dx}px,${dy}px)`
      page.style.clipPath = `inset(${y - dy}px ${W - x - w + dx}px ${H - y - h + dy}px ${x - dx}px round ${r}px)`
      $('#gq').style.opacity = cl((k - 0.85) / 0.1)
    }
    if (inn(T, 5.18, 5.5) || inn(T, 10.6, 11) || inn(T, 14.1, 14.5)) $('#gdot').style.visibility = 'hidden'

    // 18 The little clock runs up to 5:30 and becomes all there is. The dot drops from the road onto the afternoon line.
    if (inn(T, 17.6, 18.3)) {
      const k = ease.inOut(P(T, 17.62, 18)),
        e = $('#five')
      if (T < 18) {
        const small = $('#clk'),
          cw = wide(small),
          x0 = parseFloat(small.style.left) + cw / 2 - 960 - e.offsetLeft,
          sy = parseFloat(small.style.top) + 34,
          s0 = 68 / 380
        e.style.visibility = 'visible'
        e.style.opacity = 1
        e.style.filter = 'none'
        e.textContent = small.textContent
        small.style.visibility = 'hidden'
        e.style.letterSpacing = mix(-0.035, parseFloat(e.style.letterSpacing), k) + 'em'
        e.style.fontWeight = mix(550, 650, k)
        e.style.color = rgb([169, 169, 178], [247, 247, 248], k)
        e.style.transformOrigin = '960px 190px'
        const s = s0 * Math.pow(1 / s0, k)
        const g0 = (s - s0) / (1 - s0)
        e.style.transform = `translate(${mix(x0, 0, g0)}px,${mix(sy - 540, 0, k)}px) scale(${s})`
        $('#aft').style.top = mix(986, 880, k) + 'px'
        // what it grows past gets out of its way: the verdict up, the shop on down the road
        const up = (T) => -560 * ease.in(P(T, 17.68, 17.97)),
          off = (T) => 1100 * ease.in(P(T, 17.62, 17.9)),
          w = $('#w1')
        w.style.transform = `translateY(${up(T)}px)`
        smear(w, 'a', 0, up(T) - up(T - 1 / 60))
        $('#wall2').style.transform += ` translateX(${off(T)}px)`
        g.clearRect(0, 0, W, H)
        specks(6800, 1 - P(T, 17.64, 17.9))
        const low = window.MICRO?.sag?.(T) || 0 // start from the slump
        const at = (T) => {
          const p = P(T, 17.72, 17.99)
          return [mix(900, 1600, ease.inOut(p)), mix(690 + low, 886, p * p)]
        }
        trail(mix(-20, 900, ease.inOut(P(T, 17.6, 17.76))), low)
        dot(at, T, mix(26, 22, k))
      } else e.style.color = '#f7f7f8'
    }

    // 19 The hour goes back to being a point on the line: there is still some line left.
    if (inn(T, 18.68, 19.5)) {
      const e = $('#five'),
        u = mid($('#aft u')),
        k = ease.inOut(P(T, 18.68, 19.04)),
        s = Math.pow(0.03, k) * (1 + 0.02 * 0.9)
      e.style.opacity = 1
      e.style.filter = 'none'
      e.style.visibility = T < 19.03 ? 'visible' : 'hidden'
      e.style.transformOrigin = '960px 190px'
      e.style.transform = `translate(${mix(0, u[0] - 960, k)}px,${mix(0, u[1] - 540, k)}px) scale(${s})`
    }

    // 20 The dot runs back along the line, stands up as the cursor, and the search box opens from it.
    if (inn(T, 19.66, 20.42)) {
      const f = $('#field')
      $('#gdot').style.visibility = 'hidden'
      if (T < 20) {
        $('#aft u').style.opacity = 0
        const k = (T) => ease.inOut(P(T, 19.66, 19.98)),
          at = (T) => curve([1600, 886], [640, 890], [960 - FIELD / 2 + 111, 540], k(T)),
          up = ease.in(P(T, 19.86, 19.99)),
          x = dot(at, T, 22 * (1 - up)),
          [a, b] = at(T)
        if (up) {
          const w = mix(44, 9, up),
            h = mix(44, 170, up)
          x.fillStyle = rgb([255, 255, 255], GREEND, up)
          x.beginPath()
          x.roundRect(a - w / 2, b - h / 2, w, h, w / 2)
          x.fill()
        }
      } else {
        const k = spring(T, 19.97, 0.34),
          w = mix(150, FIELD, k),
          h = mix(190, 300, k),
          s = 1 + (0.05 * (T - 20)) / 1.7
        f.style.opacity = 1
        f.style.width = w + 'px'
        f.style.height = h + 'px'
        f.style.borderRadius = mix(60, 78, k) + 'px'
        // the left end stays put, scaled about the middle of the finished box as in film.js
        f.style.transform = `translate(${960 - (FIELD / 2) * s + ((s - 1) * w) / 2}px,${540 - h / 2}px) scale(${s})`
        $('#caret').style.top = h / 2 - 88 + 'px'
        $('#go').style.top = h / 2 - 112 + 'px'
        $('#zip').style.top = h / 2 - 150 + 'px'
        $('#go').style.opacity = cl((k - 0.6) / 0.3)
      }
    } else $('#caret').style.top = $('#go').style.top = $('#zip').style.top = ''

    // 22 The box shuts on its way to where you are on the map, and bursts there.
    if (inn(T, 21.68, 22)) {
      const f = $('#field'),
        k = ease.in(P(T, 21.68, 21.99)),
        w = parseFloat(f.style.width),
        h = parseFloat(f.style.height),
        x = mix(960, me(22)[0], k)
      f.style.transform = `translate(${x - w / 2}px,${540 - h / 2}px) scale(${mix(1.05, 1, k)})`
      if (T > 21.94) f.style.background = rgb(GREEND, [255, 255, 255], P(T, 21.94, 21.99))
    } else if (inn(T, 22, 22.1)) $('#field').style.visibility = 'hidden'

    // 31.5 The second paid block comes in so hard it takes "No ads" with it.
    if (inn(T, 31.28, 31.5)) {
      const x = (T) => 2000 * ease.in(P(T, 31.28, 31.5)),
        e = $('#n1')
      e.style.transform = `translateX(${x(T)}px)`
      smear(e, 'a', x(T) - x(T - 1 / 60))
      for (const r of $('#rows').children) r.style.opacity = mix(0.1, 1, P(T, 31.34, 31.5))
    }

    // 33 The words clear to the left. The top score leaves its row and becomes the start of the first bar.
    if (inn(T, 32.6, 33)) {
      const a = 32.64,
        x = (T) => -2200 * ease.in(P(T, a, 32.94)),
        e = $('#n1')
      e.style.transform = `translateX(${x(T)}px)`
      smear(e, 'a', x(T) - x(T - 1 / 60))
      const tile = $('#rows').children[0].children[0],
        r = tile.getBoundingClientRect(),
        q = $('.cr div').getBoundingClientRect(),
        k = ease.inOut(P(T, a, 32.99)),
        lit = P(T, a, a + 0.08)
      $('#rows').style.transform = `translateX(${x(T) * 0.85}px)`
      ui.tile.style.visibility = 'visible'
      ui.tile.style.opacity = mix(0.1, 1, lit)
      ui.tile.style.background = tile.style.background
      ui.tile.style.color = `rgb(255 255 255/${1 - P(k, 0.55, 0.85)})`
      rect(ui.tile, between([r.left, r.top, 104, 104, 28], [q.left, q.top, q.height, q.height, q.height / 2], k))
      tile.style.visibility = 'hidden'
    } else $('#rows').children[0].children[0].style.visibility = ''
    if (inn(T, 32.6, 33.5)) {
      $('#chart').style.visibility = T >= 32.86 ? 'visible' : 'hidden'
      // names follow from the right; the first bar stays where the tile lands and draws its track out of it
      document.querySelectorAll('.cr').forEach((e, i) => {
        if (i < 4) (i ? e : e.firstChild).style.transform = `translateX(${(1 - spring(T, 32.84 + i * 0.02, 0.32)) * 760}px)`
      })
      const b = $('.cr div')
      b.style.visibility = T >= 33 ? '' : 'hidden'
      b.style.clipPath = `inset(0 ${(b.offsetWidth - 30) * (1 - spring(T, 32.97, 0.4))}px 0 0 round 15px)`
    }
    if (inn(T, 33, 34)) $('.cr i').style.width = Math.max(30, parseFloat($('.cr i').style.width)) + 'px'

    // 40 The 91 shrinks to the tile it is on the site, and the two places it came from step out from behind it.
    if (inn(T, 39.66, 40.7)) {
      const k = spring(T, 39.66, 0.36),
        bye = 1 - spring(T, 40.24, 0.2),
        geo = (a, b) => a * Math.pow(b / a, k),
        w = geo(2000, 190) * bye,
        h = geo(1160, 190) * bye,
        home = $('#g1').offsetTop + 200, // the middle of the two big numbers
        cy = mix(540, home, k),
        on = T < 40.42,
        q = $('#green'),
        n = $('#d1')
      q.style.visibility = n.style.visibility = on ? 'visible' : 'hidden'
      q.style.zIndex = n.style.zIndex = 3
      q.style.width = w + 'px'
      q.style.height = h + 'px'
      q.style.borderRadius = Math.min(46 * cl(k * 1.15), 46 * k) * bye + 'px'
      q.style.transform = `translate(${960 - w / 2}px,${cy - h / 2}px)`
      n.textContent = 91
      n.style.transformOrigin = '960px 380px'
      n.style.transform = `translate(${-parseFloat(n.style.left) * k * 0.875}px,${cy - 540}px) scale(${geo(1.05, 0.125) * bye})`
      for (const [id, a, d] of [
        ['#g1', 40, 1],
        ['#g2', 40.25, -1],
      ]) {
        const s = spring(T, a - 0.02, 0.3),
          y = (200 - $(id).offsetHeight / 2) * 0.75
        $(id).style.transform = `translate(${d * 480 * (1 - s)}px,${y * (1 - s)}px) scale(${mix(0.25, 1, s)})`
      }
    }

    // 42.5 The view tilts down from the count to what those reviews say.
    if (inn(T, 42.2, 43.1)) {
      const y = (T) => -1000 * ease.in(P(T, 42.2, 42.6)),
        e = $('#g3')
      e.style.opacity = 1
      e.style.visibility = T < 42.6 ? 'visible' : 'hidden'
      e.style.transform = `translateY(${y(T)}px)`
      smear(e, 'a', 0, y(T) - y(T - 1 / 60))
      $('#sum').style.transform = `translateY(${360 * (1 - spring(T, 42.5, 0.4))}px)`
    }

    // 46 Push in on the last two words of the sentence until they are the whole screen.
    if (inn(T, 45.64, 46.4)) {
      const k = 0.35 * P(T, 45.64, 46) ** 2 + 0.65 * P(T, 45.64, 46) ** 4,
        over = 1 + 0.045 * (T < 46 ? k * k : 1 - spring(T, 46, 0.3)),
        sum = $('#sum'),
        [, C, O] = $('#cash').children,
        sp = [...sum.querySelectorAll('span')],
        [c0, o0] = sp.slice(-2)
      $('#cash').style.transformOrigin = '960px 306px'
      $('#cash').style.transform = `scale(${over})`
      if (T < 46) {
        sum.style.visibility = 'visible'
        sum.style.opacity = 1
        sum.style.filter = 'none'
        for (const e of sp) e.style.transform = 'none'
        C.textContent = 'Cash'
        const gap = 55.8, // as film.js sets them from 46
          x0 = 950.3 - (C.offsetWidth + gap + O.offsetWidth) / 2,
          small = [c0, o0].map((e) => e.getBoundingClientRect()),
          z = mix(1, 300 / 116, k)
        // the sentence moves as one piece with the words we are going to
        const ax = small[0].left,
          ay = (small[0].top + small[0].bottom) / 2,
          bx = mix(ax, x0, k),
          by = mix(ay, 306, k),
          box = sum.getBoundingClientRect()
        sum.style.transformOrigin = '0 0'
        sum.style.transform = `translate(${bx - (ax - box.left) * z - box.left}px,${by - (ay - box.top) * z - box.top}px) scale(${z})`
        const fade = 1 - P(k, 0.08, 0.5)
        for (const e of sp) {
          e.style.opacity = fade
          e.style.filter = 'none'
        }
        c0.style.visibility = 'hidden'
        o0.style.clipPath = 'inset(-10% -10% -10% calc(100% - .24em))' // only its full stop
        $('#cash').style.visibility = 'visible'
        $('#dress').style.visibility = 'hidden'
        $('#cash').children[0].style.opacity = 0
        let px = bx
        const s = z * (116 / 300)
        ;[C, O].forEach((e, i) => {
          if (!i) e.textContent = k < 0.3 ? 'cash' : 'Cash'
          else px += C.offsetWidth * s + mix(small[1].left - small[0].right, gap, k)
          e.style.opacity = 1
          e.style.fontWeight = mix(600, 650, cl(k))
          e.style.letterSpacing = mix(-0.04, -0.045, cl(k)) + 'em'
          e.style.transformOrigin = '0 50%'
          e.style.transform = `translate(${px}px,${by - 306}px) scale(${s})`
        })
      } else sum.style.visibility = 'hidden'
    }

    // 48 The tip tilts and runs off, and the shop names come in behind it on the same slope.
    if (inn(T, 47.64, 48)) {
      const x = (T) => 2300 * ease.in(P(T, 47.64, 47.88)),
        tilt = -6 * ease.inOut(P(T, 47.64, 47.8)),
        tr = `rotate(${tilt}deg) translateX(${x(T)}px)`
      $('#cash').style.transformOrigin = '960px 306px'
      $('#cash').style.transform = tr
      $('#dress').style.transformOrigin = '960px -254px'
      $('#dress').style.transform = tr
      smear($('#cash'), 'a', x(T) - x(T - 1 / 60))
      // every row starts just off screen, so the first name runs right behind the tip and never over it
      const off = (T) => 3400 * (1 - P(T, 47.8, 48)) ** 1.5
      document.querySelectorAll('#tick>div').forEach((e, i) => {
        const from = i % 2 ? -(parseFloat(e.style.transform.slice(11)) + e.offsetWidth) : 2500
        e.style.left = (from * off(T)) / 3400 + 'px'
      })
      smear($('#tick'), 'b', off(T) - off(T + 1 / 60))
      if (T < 47.8) $('#tick').style.visibility = 'hidden'
    }

    // 51 The names level out and stream past. The dot runs in, and that is the road.
    if (inn(T, 50.64, 51)) {
      const p = P(T, 50.64, 51),
        run = (T) => -3400 * ease.in(P(T, 50.64, 51.02)),
        lead = (T) => -2300 * ease.in(P(T, 50.7, 50.97)),
        tick = $('#tick')
      tick.style.transform = `rotate(${-6 * (1 - ease.inOut(p))}deg)`
      document.querySelectorAll('#tick>div').forEach((e, i) => (e.style.left = run(T) * (i % 2 ? 1.15 : 0.9) + 'px'))
      smear(tick, 'b', (run(T) - run(T - 1 / 60)) * 1.6)
      const e = $('#loc')
      e.style.transform = `translateX(${lead(T)}px)`
      smear(e, 'a', lead(T) - lead(T - 1 / 60))
      dot((T) => [mix(-90, 900, ease.out(P(T, 50.74, 51.02)) * 0.5 + P(T, 50.74, 51.02) * 0.5), 690], T, 26)
    }

    // 52.5 The shop they pull up at is the card. It opens from the same block, and the dot goes in to mark the time.
    if (inn(T, 52.3, 52.76)) {
      const y = (T) => -620 * ease.in(P(T, 52.38, 52.74)),
        e = $('#w1')
      e.style.transform = `translateY(${y(T)}px)`
      smear(e, 'a', 0, y(T) - y(T - 1 / 60))
    }
    if (inn(T, 52.5, 53.6)) {
      const k = spring(t, 52, 0.5, 0.76),
        c = cl(k),
        e = $('#hero'),
        w = mix(280, 1140, k),
        h = mix(368, 472, k),
        rot = e.style.transform.match(/rotate[XY]\((-?[\d.e-]+)deg/g).map((s) => parseFloat(s.slice(8)))
      e.style.width = w + 'px'
      e.style.height = h + 'px'
      e.style.borderRadius = mix(44, 50, c) + 'px'
      e.style.transform = `translate(${mix(1070, 960, k) - w / 2}px,${mix(690, 660, k) - h / 2}px) rotateX(${rot[0] * c}deg) rotateY(${rot[1] * c}deg)`
      const gone = P(T, 52.5, 52.78)
      if (gone < 1) {
        specks(11000, 1 - gone)
        trail(mix(-20, 900, ease.in(gone)))
      }
      const go = (T) => ease.inOut(P(T, 52.5, 52.9))
      if (T < 52.94) {
        const r = $('#hbn').getBoundingClientRect(),
          k = go(T),
          x = ink(),
          rw = mix(52, r.width, k),
          rh = mix(52, r.height, k)
        x.fillStyle = '#fff'
        x.beginPath()
        x.roundRect(mix(900, r.left + r.width / 2, k) - rw / 2, mix(690, r.top + r.height / 2, k) - rh / 2, rw, rh, Math.min(rw, rh) / 2)
        x.fill()
      }
    }
  }
  draw.clear = clear
  return draw

  // The line behind the dot, drawn in from the left up to x0, with the same sag as on the road.
  function trail(x0, low = 0) {
    if (x0 > 898) return
    g.save()
    g.beginPath()
    g.rect(x0, 600, 900 - x0, 200)
    g.clip()
    g.globalAlpha = 1
    g.strokeStyle = '#f7f7f8'
    g.lineWidth = 7
    g.beginPath()
    g.moveTo(-20, 690)
    g.lineTo(640, 690)
    g.quadraticCurveTo(900 - (low ? 90 : 0), 690, 900, 690 + low)
    g.stroke()
    g.restore()
  }
  // The roadside after a stop, standing still, so it can leave after its beat is over.
  function specks(X, o) {
    if (o <= 0) return
    g.lineCap = 'round'
    g.strokeStyle = '#6a6a74'
    for (const p of ROAD) {
      if (Math.abs(p.y - 690) < 26) continue
      const x = ((((p.x - X * p.d) % 2600) + 2600) % 2600) - 340
      g.globalAlpha = 0.95 * o
      g.lineWidth = 2 + p.d * 5
      g.beginPath()
      g.moveTo(x, p.y)
      g.lineTo(x + 0.01, p.y)
      g.stroke()
    }
    g.globalAlpha = 1
  }
})()
