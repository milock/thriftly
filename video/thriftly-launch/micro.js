// Small touches that help the story. Called last on every frame with T (film seconds) and t (older cut clock).
// Every value is set from T alone on every frame, so frames can be drawn in any order. Added elements live inside the
// film's own (#wall2, #gbar, #aft, #chart bars), so they follow any move or layout change made to those.
;(() => {
  const q = (s) => document.querySelector(s),
    bump = (T, a, d) => Math.sin(Math.PI * cl((T - a) / d)) ** 2, // 0 to 1 and back, soft at both ends
    add = (to, html) => {
      q(to).insertAdjacentHTML('beforeend', html)
      return q(to).lastElementChild
    }
  const css = document.createElement('style')
  css.textContent = `
#wall2 svg{position:absolute;inset:0;width:100%;height:100%;border-radius:inherit;overflow:hidden}
#gcar{position:absolute;width:5px;height:72px;border-radius:3px;background:#202124}
#aft .spent{position:absolute;top:0;bottom:0;border-radius:6px}
#chart em{position:absolute;right:0;top:0;bottom:0;width:110px;max-width:100%;border-radius:inherit;background:linear-gradient(90deg,transparent,rgb(255 255 255/.5))}
#hb2{overflow:hidden}#hb2 em{position:absolute;top:0;bottom:0;width:90px;margin-left:-45px;background:linear-gradient(90deg,transparent,rgb(255 255 255/.75),transparent)}`
  document.head.append(css)
  // What each dead end looks like, as plain shapes on the store itself (280 x 368).
  const SHUT = add(
      '#wall2',
      `<svg viewBox="0 0 280 368"><path d="M62 368V112a22 22 0 0 1 22-22h112a22 22 0 0 1 22 22v256" fill="#303036"/><g><path d="M140 128 96 174M140 128l44 46" stroke="#8b8b95" stroke-width="5" stroke-linecap="round"/><circle cx="140" cy="128" r="7" fill="#8b8b95"/><rect x="74" y="172" width="132" height="70" rx="16" fill="#8b8b95"/><rect x="102" y="201" width="76" height="12" rx="6" fill="#303036"/></g></svg>`,
    ),
    SOFA = add(
      '#wall2',
      `<svg viewBox="0 0 280 368"><g fill="#74747e">${[0, 1]
        .map(
          () =>
            `<g><path d="M62 0h124a20 20 0 0 1 20 20v44H42V20A20 20 0 0 1 62 0Z" opacity=".72"/><path d="M36 34a18 18 0 0 1 18 18v20h140V52a18 18 0 0 1 36 0v42a16 16 0 0 1-16 16H34a16 16 0 0 1-16-16V52a18 18 0 0 1 18-18Z"/></g>`,
        )
        .join('')}</g></svg>`,
    ),
    CARD = add(
      '#wall2',
      `<svg viewBox="0 0 280 368"><g><rect width="156" height="100" rx="16" fill="#d6d6dc"/><rect y="22" width="156" height="20" fill="#3a3a41"/><rect x="16" y="66" width="48" height="12" rx="6" fill="#8b8b95"/></g></svg>`,
    ),
    DOOR = add(
      '#wall2',
      `<svg viewBox="0 0 280 368"><path d="M62 368V112a22 22 0 0 1 22-22h112a22 22 0 0 1 22 22v256" fill="#ffe2ad"/><path d="M62 368V112a22 22 0 0 1 22-22h112a22 22 0 0 1 22 22v256"/></svg>`,
    ),
    GCAR = add('#gbar', '<div id="gcar"></div>'),
    SPENT = add('#aft', '<div class="spent"></div>')
  q('#aft').insertBefore(SPENT, q('#aft i'))
  const LEFT = document.createElement('em')
  const sofas = [...SOFA.querySelectorAll('g > g')]

  // The person slumps a little further after each dead end. film.js asks for this while drawing the dot on its line.
  const sag = (T) => {
    const r = RUNS.find((r) => !r.good && T >= r.s && T < r.e)
    return r ? [10, 14, 20][RUNS.indexOf(r)] * spring(T, [10.4, 13.55, 17.3][RUNS.indexOf(r)], 0.7) : 0
  }

  window.MICRO = (T, t) => {
    const on = (e, yes) => ((e.style.visibility = yes ? 'inherit' : 'hidden'), yes)

    // .4-1.5 and 18.4-19.8  The dot is a person: it breathes, tires, and perks up at "Time for one more".
    {
      const tired = spring(T, 18.35, 0.7) * (1 - spring(T, 19.12, 0.35)),
        hop = Math.sin(Math.PI * cl((T - 19.12) / 0.34)),
        s = T < 2 ? 1 + 0.14 * bump(T, 0.45, 1.1) : 1 - 0.2 * tired + 0.12 * (spring(T, 19.12, 0.4, 0.55) - spring(T, 19.12, 0.4)) * 3
      q('#aft u').style.transform = `translateY(${-26 * hop}px) scale(${s})`
    }

    // 2.75-3.6  Which one? The eye hops between stores that all look the same, and settles on none.
    if (T > 2.7 && T < 3.7) {
      const c = cam(t, T)
      WANDER.forEach((s, i) => {
        const k = bump(T, 2.72 + i * 0.13, 0.42)
        if (!k) return
        g.globalAlpha = k
        g.fillStyle = '#f7f7f8'
        g.beginPath()
        g.arc(960 + (s.p[0] - c.x) * c.z, 540 + (s.p[1] - c.y) * c.z, 11 + 6 * k, 0, 7)
        g.fill()
      })
      g.globalAlpha = 1
    }

    // 5.5-16  The search box has a caret, and every result's stars fill to the same place.
    {
      const st = T < 9 ? 5.5 : T < 12.5 ? 11 : 14.5,
        first = st === 5.5,
        typed = st + (first ? 0.95 : 0.52)
      if (on(GCAR, T >= st && T < typed + 0.9)) {
        const gq = q('#gq')
        GCAR.style.left = gq.offsetLeft + gq.offsetWidth + 7 + 'px'
        GCAR.style.top = (q('#gbar').clientHeight - 72) / 2 + 'px'
        GCAR.style.opacity = 1 - cl((T - typed - 0.35) / 0.12)
      }
      const fill = first ? ease.inOut(cl((T - 6.7) / 0.6)) : T < st + 0.5 ? 1 : ease.inOut(cl((T - st - 0.55) / 0.42))
      if (T >= 5.5 && T < 16)
        document.querySelectorAll('.gr u s').forEach((s) => {
        const empty = getComputedStyle(s.parentNode).color
        s.style.cssText = `color:transparent;background:linear-gradient(90deg,#fbbc04 ${fill * 100}%,${empty} ${fill * 100}%);-webkit-background-clip:text;background-clip:text`
      })
    }

    // 9-18  What the trip cost: the minutes just spent glow, then go cold.
    {
      const r = RUNS.find((r) => !r.good && T >= r.a && T < r.e)
      if (on(SPENT, !!r)) {
        const a = (r.m[0] - 60) / 3,
          b = 100 - parseFloat(q('#aft i').style.width),
          cool = ease.inOut(cl((T - r.s - 0.1) / 0.75))
        SPENT.style.left = a + '%'
        SPENT.style.width = Math.max(0, b - a + 0.4) + '%'
        SPENT.style.background = `linear-gradient(90deg,rgb(232 163 92/.25),rgb(232 163 92))`
        SPENT.style.opacity = 0.9 * (1 - cool)
      }
    }
    // 9-18  Each store shows why it was a wasted trip.
    if (on(SHUT, T >= 9 && T < 11)) {
      const x = T - 10,
        a = x > 0 ? 15 * Math.exp(-x * 2.6) * Math.sin(x * 9.5) : 0
      SHUT.querySelector('g').setAttribute('transform', `rotate(${a} 140 128)`)
    }
    if (on(SOFA, T >= 12.5 && T < 14.5))
      sofas.forEach((e, i) => {
        const x = T - 13,
          slide = x > 0 ? -[9, 20][i] * Math.exp(-x * 5) * Math.sin(x * 11) * 1.6 : 0
        e.setAttribute('transform', `translate(${16 + slide} ${[224, 104][i]})`)
      })
    if (on(CARD, T >= 16.5 && T < 18)) {
      const go = spring(T, 16.82, 0.36) - spring(T, 17.42, 0.4),
        no = 11 * Math.sin((T - 17.1) * 20) * bump(T, 17.05, 0.42)
      CARD.firstElementChild.setAttribute('transform', `translate(${mix(-170, 62, go) + no} 134)`)
    }
    // 52-52.5  This one is open.
    if (on(DOOR, T >= 51 && T < 52.5)) {
      const k = ease.inOut(cl((T - 51.98) / 0.34)),
        leaf = DOOR.lastElementChild
      leaf.setAttribute('fill', '#303036')
      leaf.setAttribute('transform', `translate(62 0) scale(${1 - 0.86 * k} 1) translate(-62 0)`)
      DOOR.style.opacity = 1 - cl((T - 52.38) / 0.1)
    }

    // 23-27.7  The map explains itself.
    if (T >= 22 && T < 28) {
      const c = cam(t, T),
        X = (p) => [960 + (p[0] - c.x) * c.z, 540 + (p[1] - c.y) * c.z]
      // "Within 5 miles" drawn as what it means: five miles around the person.
      if (T >= 26 && T < 27) {
        const k = spring(T, 26, 0.3),
          [x, y] = X(SDF.center)
        g.globalAlpha = 0.8 * (1 - ease.inOut(cl((T - 26.5) / 0.45)))
        g.strokeStyle = '#35bd84'
        g.lineWidth = 3
        g.beginPath()
        g.arc(x, y, MILE * 5 * c.z * k, 0, 7)
        g.stroke()
        g.globalAlpha *= 0.1
        g.fillStyle = '#35bd84'
        g.fill()
      }
      // The eight that are left nod in order of score, the order they line up in next.
      if (T >= 27.25)
        EIGHT.forEach((s, i) => {
          const k = bump(T, 27.28 + i * 0.045, 0.34)
          if (!k) return
          const [x, y] = X(s.p)
          g.globalAlpha = 1
          g.fillStyle = s.fill
          g.beginPath()
          g.arc(x, y, 15 + 6 * k, 0, 7)
          g.fill()
        })
      if (T >= 27.25) {
        // The person stays on top, as film.js draws them.
        const [x, y] = X(SDF.center)
        for (const [r, col] of [
          [24, '#0e0e10'],
          [15, '#fff'],
        ]) {
          g.fillStyle = col
          g.beginPath()
          g.arc(x, y, r, 0, 7)
          g.fill()
        }
      }
      g.globalAlpha = 1
    }

    // 28.9-29.7  First place.
    {
      const b = q('#rows').children[0].children[0],
        k = T >= 28.9 && T < 30 ? cl((T - 28.95) / 0.75) : 0
      b.style.boxShadow = k > 0 && k < 1 ? `0 0 0 ${15 * ease.out(k)}px rgb(53 189 132/${0.55 * (1 - k)})` : 'none'
      if (T >= 28.9 && T < 30) b.style.transform = `scale(${1 + 0.08 * bump(T, 28.9, 0.5)})`
    }

    // 33-37  Bars fill from a bright tip. 30 out of 30 lands. Then the points are added up, one row at a time.
    if (T >= 33 && T < 38)
      NUMS.forEach((n, i) => {
        const at = i ? (i === 1 ? 34.2 : 34.55 + i * 0.07) : 33.35
        TIPS[i].style.opacity = i ? cl((T - at) / 0.1) * (1 - cl((T - at - 0.15) / 0.4)) : cl((T - at) / 0.2) * (1 - cl((T - 34.0) / 0.35))
        const k = (i ? 0 : 0.16 * bump(T, 34.16, 0.34)) + 0.24 * bump(T, 36.1 + i * 0.075, 0.32)
        n.style.cssText = `display:inline-block;transform-origin:100% 60%;transform:scale(${1 + k})`
      })

    // 41.5-42  Google's count grows by Yelp's.
    if (T >= 41 && T < 43) q('#g3 u').textContent = `from ${Math.round(mix(2227, 2329, ease.inOut(cl((T - 41.5) / 0.5)))).toLocaleString('en-US')} reviews`

    // 43.6-45.5  Once read, the sentence steps back and leaves the two things worth knowing.
    {
      const KEY = [0, 1, 10, 11]
      q('#sum').querySelectorAll('span').forEach((s, i) => {
        const k = KEY.includes(i) ? 0 : ease.inOut(cl((T - 43.75 - i * 0.11) / 0.4))
        s.style.color = rgb([247, 247, 248], [132, 132, 142], k)
      })
    }

    // 53.5-55  The store still has hours left, and the next step is one press.
    {
      const k = ease.inOut(cl((T - 53.7) / 0.75)),
        e = q('#hb2')
      if (LEFT.parentNode !== e) e.append(LEFT)
      LEFT.style.cssText = `left:${mix(-20, 120, k)}%;opacity:${k > 0 && k < 1 ? 1 : 0}`
      q('#t9').style.color = rgb([169, 169, 178], [247, 247, 248], bump(T, 54.1, 0.8))
      const press = cl((T - 54.62) / 0.09) * (1 - spring(T, 54.74, 0.3, 0.8)),
        go = bump(T, 54.74, 0.42)
      q('#dir').style.transform = `scale(${1 - 0.07 * press})`
      q('#dir svg').style.transform = `translate(${5 * go}px,${-5 * go}px)`
    }
  }
  window.MICRO.sag = sag
  let WANDER, MILE, TIPS, NUMS
  // film.js defines the map after this file runs, so read it on first use.
  const go = window.MICRO
  window.MICRO = (T, t) => {
    if (!WANDER) {
      TIPS = [...document.querySelectorAll('#chart .cr i')].map((i) => i.appendChild(document.createElement('em')))
      NUMS = [...document.querySelectorAll('#chart .cr u b')]
      const by = [...SD].sort((a, b) => ((a.p[0] * 7.3) % 1) - ((b.p[0] * 7.3) % 1))
      WANDER = []
      for (const s of by) if (WANDER.length < 5 && s.mi > 3 && s.p[0] > SDF.center[0] - 3.5 && WANDER.every((w) => Math.hypot(w.p[0] - s.p[0], w.p[1] - s.p[1]) > 4)) WANDER.push(s)
      const k = SD.filter((s) => s.mi > 2).map((s) => Math.hypot(s.p[0] - SDF.center[0], s.p[1] - SDF.center[1]) / s.mi)
      MILE = k.reduce((a, b) => a + b) / k.length
    }
    go(T, t)
  }
  window.MICRO.sag = sag
})()
