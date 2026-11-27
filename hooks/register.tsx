import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ThemeSetArgs } from 'claude-code'

import type {} from '../types'

import { makeColors } from './make-colors.js'

// How many bikes ride the plains: 1 at the start of the 5-hour usage window,
// up to MAX_BIKES as the window runs out.
const MAX_BIKES = 8
const WINDOW_MS = 5 * 60 * 60 * 1000
const bikes = atom({ plugin: 'neon-city', key: 'bikes' } as const, 1, { shape: 'bikes-1' })

// Neon night city: hot yellow, electric cyan and magenta on blue-black.
const YELLOW = '#fcee0a'
const CYAN = '#00f0ff'
const MAGENTA = '#ff2a6d'

const { theme, problems } = makeColors({
  label: 'Neon City',
  only: 'dark',
  roles: { accent: YELLOW, danger: '#ff003c', success: '#00ff9f', warning: '#ff9e00', pro: '#ff2bd6' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#07070d',
        'surface-1': '#0e0e18',
        'surface-2': '#141422',
        'surface-3': '#1a1a2b',
        'text-primary': '#f1f2ff',
        'text-secondary': '#c3c6e6',
        'text-muted': '#9497bd',
      },
    },
    git: { added: '#00ff9f', removed: '#ff003c', modified: CYAN, merged: '#ff2bd6', conflicting: '#ff9e00' },
  },
})

// One long, low, fully faired motorcycle, facing right, wheels resting on y=0:
// a light trail, two big disc wheels, a body with a raised tail and a rounded
// nose, a bubble windscreen, a rider tucked flat, and lights.
const bike = (color: string) => `
<path d="M-160 -12H-14" stroke="${color}" stroke-width="3.5" stroke-linecap="round" opacity="0.45"/>
<path d="M-100 -22H-14" stroke="${color}" stroke-width="1.5" opacity="0.3"/>
<circle cx="0" cy="-14" r="14" fill="#07070d" stroke="${color}" stroke-width="2.5"/>
<circle cx="0" cy="-14" r="8.5" fill="${color}" opacity="0.22"/>
<circle cx="0" cy="-14" r="2.5" fill="${color}"/>
<circle cx="90" cy="-14" r="14" fill="#07070d" stroke="${color}" stroke-width="2.5"/>
<circle cx="90" cy="-14" r="8.5" fill="${color}" opacity="0.22"/>
<circle cx="90" cy="-14" r="2.5" fill="${color}"/>
<path d="M-12 -34Q-2 -46 20 -38L32 -27H58Q84 -33 100 -25Q108 -19 104 -11L96 -9Q90 -24 76 -16L62 -7H24Q14 -7 10 -18Q4 -28 -12 -34Z" fill="#0b0814" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>
<path d="M60 -27Q68 -42 88 -35L95 -27Z" fill="${color}" fill-opacity="0.3" stroke="${color}" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M24 -29L46 -42L54 -38L38 -27Z" fill="#0b0814" stroke="${color}" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M48 -38L62 -31" stroke="${color}" stroke-width="2" stroke-linecap="round"/>
<circle cx="52" cy="-46" r="6.5" fill="#0b0814" stroke="${color}" stroke-width="1.8"/>
<path d="M54 -48H59" stroke="${color}" stroke-width="2" stroke-linecap="round" opacity="0.8"/>
<path d="M16 -19H80" stroke="${color}" stroke-width="1.5" opacity="0.55"/>
<circle cx="30" cy="-12" r="3" fill="#ffffff" opacity="0.7"/>
<circle cx="102" cy="-18" r="2.8" fill="#ffffff"/>`

// The theme's neon palette: cyan, yellow, magenta, red, green, amber and pink.
const RIDER_COLORS = ['#00f0ff', '#fcee0a', '#ff2a6d', '#ff003c', '#00ff9f', '#ff9e00', '#ff2bd6']

// A seed picked once per load, so each bike keeps its height between redraws
// but the riders land somewhere new each session.
const SEED = Math.floor(Math.random() * 2 ** 31)

// A small seeded random number in [0, 1) for bike `i`'s `n`th trait.
const random = (i: number, n: number) => {
  let t = (SEED + i * 7919 + n * 104729) | 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)

  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// Each bike gets a random height on the plain (lower is nearer and larger),
// a direction, a pace and a resting place for people who asked for reduced motion.
const riders = (count: number) => {
  let styles = ''
  const layers: { y: number; shape: string }[] = []
  for (let i = 0; i < count; i++) {
    const y = Math.round(750 + random(i, 0) * 235)
    const s = 0.22 + ((y - 730) / 270) * 0.7
    const isLeftward = random(i, 1) < 0.5
    const rest = Math.round(150 + random(i, 2) * 1300)
    const seconds = Math.round(10 + random(i, 3) * 10)
    const from = isLeftward ? 1800 - rest : -200 - rest
    const to = isLeftward ? -200 - rest : 1800 - rest
    styles += `@keyframes ride${i} { from { transform: translateX(${from}px); } to { transform: translateX(${to}px); } }
  .r${i} { animation: ride${i} ${seconds}s linear infinite; animation-delay: -${(random(i, 4) * seconds).toFixed(1)}s; }
`
    layers.push({ y, shape: `<g class="r${i}"><g transform="translate(${rest} ${y}) scale(${isLeftward ? -s : s} ${s})">${bike(RIDER_COLORS[Math.floor(random(i, 5) * RIDER_COLORS.length)]!)}</g></g>
` })
  }
  // Far bikes first, so nearer ones pass in front of them.
  const shapes = layers.sort((a, b) => a.y - b.y).map(layer => layer.shape).join('')

  return { styles, shapes }
}

const scene = (count: number) => {
  const { styles, shapes } = riders(count)

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<style>
  ${styles}
  .grid { animation: run 6s linear infinite; }
  @keyframes run { from { transform: translateY(0); } to { transform: translateY(60px); } }
  .scan { animation: drift 14s linear infinite; opacity: 0.05; }
  @keyframes drift { from { transform: translateY(-1000px); } to { transform: translateY(1000px); } }
  .win { animation: hum 7s ease-in-out infinite alternate; }
  .win.b { animation-delay: -3s; }
  @keyframes hum { from { opacity: 0.35; } to { opacity: 0.8; } }
</style>
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#05050a"/>
    <stop offset="0.55" stop-color="#120a24"/>
    <stop offset="0.72" stop-color="#3a0b33"/>
    <stop offset="0.73" stop-color="#07070d"/>
    <stop offset="1" stop-color="#05050a"/>
  </linearGradient>
  <radialGradient id="sun" cx="0.5" cy="0.72" r="0.45">
    <stop offset="0" stop-color="${MAGENTA}" stop-opacity="0.45"/>
    <stop offset="1" stop-color="${MAGENTA}" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#07070d" stop-opacity="1"/>
    <stop offset="0.4" stop-color="#07070d" stop-opacity="0"/>
  </linearGradient>
  <clipPath id="floor"><rect x="0" y="730" width="1600" height="270"/></clipPath>
</defs>
<rect width="1600" height="1000" fill="url(#sky)"/>
<rect width="1600" height="1000" fill="url(#sun)"/>
<!-- far range -->
<path d="M0 730V600L90 540L170 580L260 470L340 530L420 450L500 520L560 490L620 560L700 600L900 600L980 540L1060 470L1130 520L1210 430L1290 500L1360 460L1450 540L1530 500L1600 550V730Z" fill="#100a1e" stroke="${CYAN}" stroke-width="1.5" stroke-opacity="0.55" stroke-linejoin="round"/>
<!-- near range -->
<path d="M0 730V650L110 590L200 640L300 560L380 620L460 590L560 660L640 700L960 700L1040 650L1140 580L1230 630L1320 560L1420 620L1510 590L1600 640V730Z" fill="#0b0814" stroke="${MAGENTA}" stroke-width="2" stroke-opacity="0.75" stroke-linejoin="round"/>
<!-- peak glints -->
<g class="win" fill="${YELLOW}">
  <circle cx="260" cy="470" r="2.5"/><circle cx="1210" cy="430" r="2.5"/>
</g>
<g class="win b" fill="${CYAN}">
  <circle cx="420" cy="450" r="2"/><circle cx="1060" cy="470" r="2"/><circle cx="1360" cy="460" r="2"/>
</g>
<line x1="0" y1="730" x2="1600" y2="730" stroke="${MAGENTA}" stroke-width="2" opacity="0.8"/>
<!-- floor grid -->
<g clip-path="url(#floor)" stroke="${MAGENTA}" stroke-width="1.5" opacity="0.55" fill="none">
  <g class="grid">
    <path d="M0 730H1600M0 790H1600M0 850H1600M0 910H1600M0 970H1600M0 1030H1600M0 670H1600"/>
  </g>
  <path d="M800 730L-1600 1000M800 730L-800 1000M800 730L0 1000M800 730L400 1000M800 730L800 1000M800 730L1200 1000M800 730L1600 1000M800 730L2400 1000M800 730L3200 1000"/>
</g>
<rect y="730" width="1600" height="270" fill="url(#fade)"/>
<!-- riders -->
${shapes}
<rect class="scan" width="1600" height="120" fill="${CYAN}"/>
</svg>`
}

// Bikes for the time left in the 5-hour usage window; before the first
// reading (or off a subscription), time since this session started.
const countBikes = async ($: EngineInterface): Promise<number> => {
  const now = await $.clock.now()
  const { rateLimits, startedAt } = await $.session.usage()
  const window = rateLimits.find(one => one.kind === 'five_hour')
  const remaining = window?.resetsAt !== undefined ? Date.parse(window.resetsAt) - now : WINDOW_MS - (now - startedAt)
  const elapsed = Math.min(1, Math.max(0, 1 - remaining / WINDOW_MS))

  return Math.min(MAX_BIKES, 1 + Math.floor(elapsed * MAX_BIKES))
}

const COLORS_ONLY: ThemeSetArgs = {
  colors: theme,
  backdrop: { scene: 'neon-city', glass: { blur: 18, tint: '#07070d', opacity: 0.72 } },
}

const LOOK: ThemeSetArgs = {
  ...COLORS_ONLY,
  style: {
    // Themes take only generic fonts, so this approximates a squared-off
    // techno face such as Electrolize: wide-set mono headings, airy sans text.
    Text: { fontFamily: ['sans'], letterSpacing: 0.3 },
    Heading: { color: YELLOW, fontFamily: ['mono'], fontWeight: 'bold', letterSpacing: 2 },
    UserMessage: {
      color: '#f1f2ff',
      backgroundColor: '#14120a',
      borderColor: YELLOW,
      borderWidth: 1,
      radius: 14,
      padding: 14,
      shadow: { x: 0, y: 0, blur: 14, color: '#fcee0a55' },
    },
    AssistantMessage: {
      color: '#f1f2ff',
      backgroundColor: '#0b0f16',
      borderColor: '#00f0ff99',
      borderWidth: 1,
      radius: 14,
      padding: 14,
      shadow: { x: 0, y: 0, blur: 16, color: '#00f0ff33' },
    },
    ToolUse: {
      color: CYAN,
      fontFamily: ['code'],
      backgroundColor: '#0e0e18',
      borderColor: '#ff2a6d88',
      borderWidth: 1,
      radius: 8,
      paddingX: 8,
    },
  },
}

export const register: Register = on => {
  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)
    const count = await read($, bikes)

    return (
      <Svg
        source={scene(count)}
        alt={`Neon-edged mountain ranges over a glowing grid at night, with ${count} motorcycle${count === 1 ? '' : 's'} riding across it`}
      />
    )
  })

  // Recount when usage is measured (after each turn) and once a minute.
  on('session.measure', async ($, e, next) => {
    const count = await countBikes($)
    await update($, bikes, () => count)

    return next(e)
  })

  on('session.start', async ($, e, next) => {
    const recount = async () => {
      const count = await countBikes($)
      await update($, bikes, old => (old === count ? old : count))
    }
    await recount()
    $.clock.every(60_000, () => void recount())

    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }
    let set
    try {
      set = await $.theme.set(LOOK)
    } catch (error) {
      $.ui.log(String(error))
      set = await $.theme.set(COLORS_ONLY)
    }
    if (!set.isDrawn) {
      $.ui.status(set.reason)
    }

    return next(e)
  })
}
