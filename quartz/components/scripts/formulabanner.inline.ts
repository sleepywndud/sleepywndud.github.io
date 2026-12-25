interface BannerData {
  sideScale: number
  forms: string[] // SVG outlines in 1/100 pt, centred on 0,0
  star: [number, number, number, number][] // formula, x, y, scale (star radius = 1)
  side: [number, number, number][] // formula, x, y on a 2000 x 200 canvas
}

interface Bit {
  path: Path2D
  x: number
  y: number
  scale: number
  side: boolean
  dist: number
  delay: number
  radius: number
  turns: number
  phase: number
  wobble: number
  height: number
  jitter: number
  tilt: number
}

const WIDTH = 2000
const HEIGHT = 200
const R = (HEIGHT * 0.93) / 2 // star radius
const SPREAD = 650 / R // half width of the galaxy
const LOOP = 10 // seconds
const SCATTER = LOOP - 2
const START = 4.6 // begin on the finished star
const TAU = 2 * Math.PI
const TILT = (66 * Math.PI) / 180

const clamp = (v: number) => Math.max(0, Math.min(1, v))
const smooth = (v: number) => {
  v = clamp(v)
  return v * v * v * (v * (6 * v - 15) + 10)
}
const overshoot = (v: number) => {
  v = clamp(v) - 1
  return 1 + 2.2 * v * v * v + 1.2 * v * v
}

// Seeded, so the formulas fly the same way on every visit.
function seededRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeBits(data: BannerData): Bit[] {
  const rnd = seededRandom(11)
  const paths = data.forms.map((d) => new Path2D(d))
  const make = (form: number, x: number, y: number, scale: number, side: boolean): Bit => {
    const radius = side ? 0.6 + 0.5 * rnd() : 0.15 + Math.pow(rnd(), 0.7)
    const dist = Math.hypot(x, y)
    return {
      path: paths[form],
      x,
      y,
      scale,
      side,
      dist,
      delay: side ? 1.1 + 0.2 * rnd() : dist,
      radius,
      turns: radius < 0.5 ? 2 : 1, // whole turns, so the loop closes
      phase: rnd() * TAU,
      wobble: rnd() * TAU,
      height: (rnd() + rnd() - 1) * 0.17,
      jitter: rnd() * 0.15,
      tilt: rnd() - 0.5,
    }
  }
  return [
    ...data.star.map(([f, x, y, s]) => make(f, x, y, s * R, false)),
    ...data.side.map(([f, x, y]) => make(f, x / R, y / R, data.sideScale, true)),
  ]
}

function draw(ctx: CanvasRenderingContext2D, bits: Bit[], color: string, t: number) {
  const { width, height } = ctx.canvas
  const px = width / WIDTH
  const turn = (TAU * t) / LOOP
  const ring = t - 2.75 // shockwave, starts when the star is complete
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = ctx.strokeStyle = color
  ctx.lineJoin = "round"

  for (const b of bits) {
    // place in the galaxy
    const angle = b.phase + turn * b.turns
    const u = b.radius * Math.cos(angle)
    const v = b.radius * Math.sin(angle)
    const gx = u * SPREAD
    const gy = v * Math.cos(TILT) * 0.95 - b.height * 0.8 - 0.03 * u - 0.1
    const gz = -v * Math.sin(TILT)

    // w: 0 = galaxy, 1 = star
    const w =
      t < 5
        ? (b.side ? smooth : overshoot)(
            (t - 0.8 - 0.55 * b.delay - b.jitter) / (b.side ? 1.4 : 1.1),
          )
        : 1 - smooth((t - SCATTER - 0.3 * (1.25 - b.delay) - b.jitter) / 1.2)

    // place around / in the star
    let hx = b.x
    let hy = b.y
    let scale = b.scale
    let sway = 0
    if (b.side) {
      const push = ring > 0 ? Math.exp(-(((ring * 7.5 - b.dist) / 0.9) ** 2)) : 0
      hx += 0.03 * Math.cos(turn * 2 + b.wobble) + (0.09 * push * b.x) / b.dist
      hy += 0.025 * Math.sin(turn * 3 + b.wobble)
      scale *= 1 + 0.1 * push
      sway = 0.02 * Math.sin(turn * 2 + b.wobble) * w
    } else if (ring > 0) {
      scale *= 1 + 0.18 * Math.exp(-(((ring * 2.1 - b.dist) / 0.17) ** 2))
    }

    const z = gz * (1 - w)
    const persp = 2.6 / (2.6 + z)
    const loose = b.side ? 1.5 : 1.35
    const s = (persp * (loose + (scale - loose) * w) * px) / 100
    const theta = b.tilt * 0.7 * (1 - w) + sway
    const cos = Math.cos(theta) * s
    const sin = Math.sin(theta) * s
    ctx.globalAlpha = 1 - (1 - clamp(w)) * clamp(0.25 + 0.45 * z) - 0.35 * clamp(z) * clamp(w)
    ctx.setTransform(
      cos,
      sin,
      -sin,
      cos,
      width / 2 + (gx + (hx - gx) * w) * persp * R * px,
      height / 2 + (gy + (hy - gy) * w) * persp * R * px,
    )
    ctx.fill(b.path)
    if (!b.side && w > 0.02) {
      ctx.lineWidth = ((0.3 * px) / s) * w // thicken the tiny type in the star
      ctx.stroke(b.path)
    }
  }
}

let loaded: Promise<Bit[]> | undefined
const load = (src: string) =>
  (loaded ??= fetch(src)
    .then((res) => {
      if (!res.ok) throw new Error(`formula banner: ${res.status}`)
      return res.json()
    })
    .then(makeBits)
    .catch((err) => {
      loaded = undefined // try again on the next visit
      throw err
    }))

document.addEventListener("nav", async () => {
  const canvas = document.querySelector<HTMLCanvasElement>("canvas.formula-banner")
  const ctx = canvas?.getContext("2d")
  if (!canvas || !ctx) return

  let gone = false
  const cleanups: (() => void)[] = []
  window.addCleanup(() => {
    gone = true
    cleanups.forEach((fn) => fn())
  })

  let bits: Bit[]
  try {
    bits = await load(canvas.dataset.src!)
  } catch (err) {
    console.error(err)
    return
  }
  if (gone) return

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
  let color = getComputedStyle(canvas).color
  let time = START
  let last: number | undefined
  let frame = 0
  let visible = true

  const paint = () => draw(ctx, bits, color, time)
  const tick = (now: number) => {
    if (last !== undefined) time = (time + (now - last) / 1000) % LOOP
    last = now
    paint()
    frame = requestAnimationFrame(tick)
  }
  const update = () => {
    cancelAnimationFrame(frame)
    last = undefined
    if (reduced.matches) {
      time = START
      paint()
    } else if (visible) {
      frame = requestAnimationFrame(tick)
    }
  }
  // At least 2 canvas pixels per screen point, so the small formulas stay sharp.
  const resize = () => {
    const w = Math.min(
      5120,
      Math.round(canvas.clientWidth * Math.max(2, window.devicePixelRatio || 1)),
    )
    if (!w || w === canvas.width) return
    canvas.width = w
    canvas.height = Math.round((w * HEIGHT) / WIDTH)
    paint()
  }
  const recolor = () => {
    color = getComputedStyle(canvas).color
    paint()
  }

  const sizes = new ResizeObserver(resize)
  const views = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting // pause while scrolled out of view
    update()
  })
  resize()
  update()
  sizes.observe(canvas)
  views.observe(canvas)
  window.addEventListener("resize", resize)
  document.addEventListener("themechange", recolor)
  reduced.addEventListener("change", update)
  cleanups.push(() => {
    cancelAnimationFrame(frame)
    sizes.disconnect()
    views.disconnect()
    window.removeEventListener("resize", resize)
    document.removeEventListener("themechange", recolor)
    reduced.removeEventListener("change", update)
  })
})
