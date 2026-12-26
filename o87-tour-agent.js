/* o87 tour helper
 *
 * Add one line to any project that the o87 portfolio tour should walk through:
 *   <script src="https://o87-portfolio.pages.dev/o87-tour-agent.js" defer></script>
 *
 * The portfolio shows each project in a frame, and browsers do not let one site scroll or click inside another site's
 * frame. So the project carries this helper, which does it from the inside when the portfolio asks. It does nothing at
 * all outside a frame, or when the asking page is not the o87 portfolio.
 *
 * What it does when the tour starts: it plays the project's own story (window.O87_TOUR.steps), or, with no steps,
 * scrolls the whole page from top to bottom at an even pace, pausing at every screenful so animations can finish.
 *
 * A project can describe its story before this script loads:
 *   window.O87_TOUR = {
 *     steps: [
 *       { wait: 3000 },                          // let an opening animation play
 *       { click: '#enter', wait: 5000 },         // press a button, then let what it starts play
 *       { run: async (t) => {} },                // custom moves: t.press, t.sleep, t.alive, t.paused, t.now (a clock that stops while paused), t.dot, t.pulse, t.hide
 *       { scroll: true },                        // scroll the whole page (options: { speed, dwell, scroller, wheel })
 *     ]
 *   }
 * The portfolio's tour can speed the story up or slow it down (its « / » buttons): every pause, the dot's travel and the scroll pace follow.
 * `click` takes a CSS selector. The first visible match is pressed; the helper waits up to 8 s for it to appear.
 */
(function () {
  'use strict'
  if (window.__o87TourAgent || window.parent === window) return
  window.__o87TourAgent = true

  var TRUSTED = [/^https:\/\/([a-z0-9-]+\.)?o87-portfolio\.pages\.dev$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/]
  var trusted = function (origin) { return TRUSTED.some(function (r) { return r.test(origin) }) }
  var parentWin = window.parent
  var run = 0            // the id of the walk that is allowed to continue; bumping it stops the others
  var running = false
  var rate = 1           // how fast the portfolio's tour wants the story told: 1 is normal, 2 twice as fast
  var ghost = null

  function say(type, extra) {
    try { parentWin.postMessage(Object.assign({ source: 'o87-tour', type: type }, extra || {}), '*') } catch (e) { /* parent gone */ }
  }

  var frame = function () { return new Promise(function (r) { requestAnimationFrame(r) }) }
  var ease = function (t) { return -(Math.cos(Math.PI * t) - 1) / 2 }

  /* A visitor who touches the project takes over: the walk stands still until they have left it alone for HOLD ms.
     now() is a clock that stops meanwhile, so every pause and movement picks up where it was. */
  var HOLD = 5000, holdFrom = 0, holdUntil = 0, lost = 0, told = 0
  function now() {
    var t = performance.now()
    if (holdFrom) {
      if (t < holdUntil) return holdFrom - lost
      lost += holdUntil - holdFrom; holdFrom = 0
    }
    return t - lost
  }
  function paused() { now(); return !!holdFrom }
  ;['pointerdown', 'touchstart', 'touchmove', 'wheel', 'keydown'].forEach(function (type) {
    window.addEventListener(type, function (e) {
      if (!e.isTrusted || !running) return      // the walk's own presses are not the visitor
      var t = performance.now()
      now()
      if (!holdFrom) holdFrom = t
      holdUntil = t + HOLD
      hideGhost()
      if (t - told > 300) { told = t; say('touch') }
    }, { capture: true, passive: true })
  })

  /* a sleep that ends early when the walk is stopped, and waits while the visitor has the page */
  function sleep(ms, id) {
    return new Promise(function (resolve) {
      var end = now() + ms / rate
      ;(function tick() {
        if (id !== run || now() >= end) return resolve()
        setTimeout(tick, paused() ? 100 : Math.min(100, Math.max(0, end - now())))
      })()
    })
  }

  function visible(el) {
    if (!el || el.disabled) return false
    var r = el.getBoundingClientRect(), s = getComputedStyle(el)
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0' && s.pointerEvents !== 'none'
  }
  async function waitFor(selector, id, ms) {
    for (var t = 0; t < ms && id === run; t += 100) {
      var el = [].slice.call(document.querySelectorAll(selector)).filter(visible)[0]
      if (el) return el
      await sleep(100, id)
    }
    return null
  }

  /* a small glowing dot that travels to whatever is about to be pressed, so a visitor can follow the story */
  function moveGhost(x, y, ms) {
    if (!ghost) {
      ghost = document.createElement('div')
      ghost.setAttribute('aria-hidden', 'true')
      ghost.style.cssText = 'position:fixed;left:0;top:0;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;z-index:2147483647;pointer-events:none;' +
        'background:radial-gradient(circle,rgba(255,255,255,.95) 0 22%,rgba(53,230,255,.75) 24% 55%,rgba(181,140,255,0) 70%);box-shadow:0 0 18px 4px rgba(53,230,255,.6);' +
        'transform:translate(' + innerWidth / 2 + 'px,' + innerHeight + 'px);opacity:0;transition:transform .7s cubic-bezier(.45,0,.2,1),opacity .3s'
      document.documentElement.appendChild(ghost)
    }
    ghost.style.transitionDuration = ms / rate + 'ms,300ms'
    ghost.style.opacity = '1'
    ghost.style.transform = 'translate(' + x + 'px,' + y + 'px)'
  }
  function pulse() {
    if (!ghost) return
    ghost.animate([{ scale: '1' }, { scale: '1.9' }, { scale: '1' }], { duration: 380, easing: 'ease-out' })
  }
  function hideGhost() { if (ghost) { ghost.style.opacity = '0' } }

  async function press(selector, id, opts) {
    var el = await waitFor(selector, id, 8000)
    if (!el || id !== run) return
    var r = el.getBoundingClientRect()
    if (r.top < 0 || r.bottom > innerHeight) {          // bring it into view first, gently
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      await sleep(700, id)
      r = el.getBoundingClientRect()
    }
    moveGhost(r.left + r.width / 2, r.top + r.height / 2, 700)
    await sleep(800, id)
    if (id !== run) return
    pulse()
    await sleep(220, id)
    var o = { bubbles: true, cancelable: true, view: window, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }
    ;['pointerdown', 'mousedown', 'pointerup', 'mouseup'].forEach(function (t) {
      try { el.dispatchEvent(new (t.indexOf('pointer') === 0 ? PointerEvent : MouseEvent)(t, o)) } catch (e) { /* older browser */ }
    })
    el.click()
    if (!opts || opts.hide !== false) setTimeout(hideGhost, 900)
  }

  /* scroll the whole page at an even pace; pause at every screenful so scroll-triggered animations can finish */
  async function scrollAll(id, o) {
    o = o || {}
    var el = (o.scroller && document.querySelector(o.scroller)) || document.scrollingElement || document.documentElement
    var speed = o.speed || 230                  // pixels per second
    var dwell = o.dwell == null ? 1100 : o.dwell
    var y = el.scrollTop, ramp = 0, last = performance.now(), nextStop = y + innerHeight * 0.85
    var started = last
    while (id === run && performance.now() - started < 120000) {
      var max = el.scrollHeight - el.clientHeight
      if (y >= max - 1) break
      await frame()
      if (paused()) { y = el.scrollTop; ramp = 0; last = performance.now(); continue }   // and carry on from wherever they leave it
      var t = performance.now(), dt = Math.min(0.05, (t - last) / 1000)
      last = t
      ramp = Math.min(1, ramp + dt / 1.4)       // leave at a crawl, like a gimbal easing in
      var step = speed * rate * ease(ramp) * dt
      y = Math.min(max, y + step)
      if (o.wheel) window.dispatchEvent(new WheelEvent('wheel', { deltaY: step, bubbles: true, cancelable: true }))
      else el.scrollTo({ top: y, behavior: 'instant' })
      if (y >= nextStop && y < max - 4) {
        await sleep(dwell, id)
        ramp = 0; last = performance.now(); nextStop = y + innerHeight * 0.85
      }
    }
    await sleep(1200, id)                        // rest on the last screen
  }

  /* pages that move on a scroll *gesture* rather than scrolling (a gated, step-by-step site): send a run of wheel ticks, like a visitor's thumb */
  async function wheelTicks(id, o) {
    var n = o.n || 4, every = o.every || 600
    for (var k = 0; k < n && id === run; k++) {
      window.dispatchEvent(new WheelEvent('wheel', { deltaY: o.delta || 120, bubbles: true, cancelable: true }))
      await sleep(every, id)
    }
  }

  async function walk(id) {
    var cfg = window.O87_TOUR || {}
    var steps = cfg.steps && cfg.steps.length ? cfg.steps : [{ wait: 1200 }, { scroll: true }]
    for (var i = 0; i < steps.length && id === run; i++) {
      var s = steps[i]
      if (s.click) await press(s.click, id, s)
      if (s.wheel) await wheelTicks(id, typeof s.wheel === 'object' ? s.wheel : {})
      // a site's own choreography, for what a selector cannot reach (3D scenes, games): it is handed the helper's tools
      if (s.run) await s.run({
        sleep: function (ms) { return sleep(ms, id) },
        alive: function () { return id === run },
        paused: paused, now: now,
        press: function (sel) { return press(sel, id) },
        dot: moveGhost, pulse: pulse, hide: hideGhost
      })
      if (s.scroll) await scrollAll(id, typeof s.scroll === 'object' ? s.scroll : {})
      if (s.wait) await sleep(s.wait, id)
      say('progress', { at: i + 1, of: steps.length })
    }
    hideGhost()
    if (id === run) { running = false; say('done') }
  }

  window.addEventListener('message', function (e) {
    if (e.source !== parentWin || !trusted(e.origin) || !e.data || e.data.source !== 'o87-tour') return
    if (typeof e.data.k === 'number' && e.data.k >= 0.25 && e.data.k <= 4) rate = e.data.k
    if (e.data.type === 'start') {
      if (!running) { running = true; var id = ++run; say('started'); walk(id) }
      else say('started')
    } else if (e.data.type === 'stop') {
      run++; running = false; holdFrom = 0; hideGhost()
    }
  })
  say('hello')
})()
