import { create } from 'zustand'

export type Quality = 'low' | 'medium' | 'high' | 'ultra'
export type Lamp = 'warm' | 'neutral' | 'cool'
export type Phase = 'loading' | 'ready' | 'arriving' | 'exploring' | 'error'
export type Panel = 'rooms' | 'settings' | 'help' | null

/** `supersample` is the lowest pixel ratio used, so ordinary monitors get smoother edges on Ultra. */
export const QUALITY: Record<
  Quality,
  { dpr: number; shadow: number; probe: number; detail: number; anisotropy: number; maps: 'low' | 'medium' | 'high'; supersample: number }
> = {
  low: { dpr: 1, shadow: 1024, probe: 64, detail: 5.5, anisotropy: 2, maps: 'low', supersample: 1 },
  medium: { dpr: 1.5, shadow: 2048, probe: 128, detail: 10, anisotropy: 4, maps: 'medium', supersample: 1 },
  high: { dpr: 2, shadow: 4096, probe: 256, detail: 40, anisotropy: 8, maps: 'high', supersample: 1 },
  ultra: { dpr: 2, shadow: 6144, probe: 512, detail: 40, anisotropy: 16, maps: 'high', supersample: 1.5 },
}

export const pixelRatio = (q: Quality) => Math.min(Math.max(window.devicePixelRatio, QUALITY[q].supersample), QUALITY[q].dpr)

/** Lamp colour relative to the baked 3000 K light. */
export const LAMPS: Record<Lamp, { label: string; tint: [number, number, number] }> = {
  warm: { label: 'Warm', tint: [1, 1, 1] },
  neutral: { label: 'Neutral', tint: [0.93, 1.01, 1.24] },
  cool: { label: 'Cool', tint: [0.87, 1.02, 1.5] },
}

/** Values that change every frame live here, outside React. */
export const live = {
  keys: new Set<string>(),
  stick: { x: 0, y: 0 },
  /** Look stick on touch screens: -1..1, right and up are positive. */
  turn: { x: 0, y: 0 },
  /** Accumulated look delta in pixels since the last frame. */
  look: { x: 0, y: 0 },
  position: { x: 0, y: 0, z: 0 },
  yaw: 0,
  /** The touch hint has been shown in this visit. */
  hinted: false,
  pointer: { x: 0, y: 0, inside: false },
  /** Hotspot under the crosshair or the mouse. */
  aim: null as string | null,
  /** Hotspot marker elements, positioned by the render loop. */
  markers: new Map<string, HTMLElement>(),
  /** Hotspot at a screen position (-1..1), set while a scene is mounted. */
  pick: null as ((x: number, y: number) => string | null) | null,
  /** Room name elements in the overview, positioned by the render loop. */
  labels: new Map<string, HTMLElement>(),
  /** Zoom steps since the last frame in the overview; positive moves away. */
  zoom: 0,
  /** Hurry the entrance along. */
  skip: false,
}

export function resetLive() {
  live.keys.clear()
  live.stick.x = live.stick.y = live.turn.x = live.turn.y = live.look.x = live.look.y = live.zoom = 0
  live.aim = null
  live.hinted = false
}

type TourState = {
  phase: Phase
  progress: number
  stage: string
  error: string | null
  mode: string
  view: 'walk' | 'overview'
  lamp: Lamp
  switchingMode: boolean
  quality: Quality
  autoQuality: boolean
  sensitivity: number
  speed: number
  room: string | null
  panel: Panel
  minimap: boolean
  hotspots: boolean
  hotspot: string | null
  roomInfo: boolean
  locked: boolean
  touch: boolean
  fading: boolean
  teleport: { room: string; n: number } | null
  finishes: Record<string, { color: string; roughness?: number; label: string }>
  set: (patch: Partial<Omit<TourState, 'set'>>) => void
  goTo: (room: string) => void
  setFinish: (hotspot: string, f: { color: string; roughness?: number; label: string }) => void
  savePrefs: (patch: Partial<Pick<TourState, 'sensitivity' | 'speed' | 'quality' | 'autoQuality'>>) => void
  reset: (mode: string) => void
}

const PREFS = 'mdesien-tour-prefs'

export function detectQuality(): Quality {
  if (typeof window === 'undefined') return 'medium'
  const nav = navigator as Navigator & { deviceMemory?: number }
  const touch = window.matchMedia('(pointer: coarse)').matches
  const cores = nav.hardwareConcurrency ?? 4
  const memory = nav.deviceMemory ?? 8
  if (touch) return cores >= 6 && memory >= 6 ? 'medium' : 'low'
  return cores >= 8 && memory >= 8 ? 'high' : 'medium'
}

function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS) ?? '{}')
    const out: Partial<Pick<TourState, 'sensitivity' | 'speed' | 'quality' | 'autoQuality'>> = {}
    if (typeof p.sensitivity === 'number') out.sensitivity = Math.min(2, Math.max(0.3, p.sensitivity))
    if (typeof p.speed === 'number') out.speed = Math.min(2, Math.max(0.5, p.speed))
    if (p.autoQuality === false && p.quality in QUALITY) {
      out.quality = p.quality
      out.autoQuality = false
    }
    return out
  } catch {
    return {}
  }
}

const session: Partial<TourState> & Pick<TourState, 'phase' | 'progress' | 'stage' | 'error' | 'view' | 'lamp' | 'switchingMode' | 'room' | 'panel' | 'hotspots' | 'hotspot' | 'roomInfo' | 'locked' | 'fading' | 'teleport' | 'finishes'> = {
  phase: 'loading' as Phase,
  progress: 0,
  stage: 'Preparing',
  error: null,
  switchingMode: false,
  room: null,
  panel: null as Panel,
  hotspots: true,
  hotspot: null,
  roomInfo: false,
  locked: false,
  fading: false,
  teleport: null,
  view: 'walk' as const,
  lamp: 'warm' as Lamp,
  finishes: {},
}

export const useTour = create<TourState>((set, get) => ({
  ...session,
  mode: 'day',
  quality: 'medium',
  autoQuality: true,
  sensitivity: 1,
  speed: 1,
  minimap: true,
  touch: false,
  set: (patch) => set(patch),
  goTo: (room) => {
    set((s) => ({ teleport: { room, n: (s.teleport?.n ?? 0) + 1 }, view: 'walk', panel: null, hotspot: null, roomInfo: false }))
  },
  setFinish: (hotspot, f) => set((s) => ({ finishes: { ...s.finishes, [hotspot]: f } })),
  savePrefs: (patch) => {
    set(patch)
    const { sensitivity, speed, quality, autoQuality } = get()
    try {
      localStorage.setItem(PREFS, JSON.stringify({ sensitivity, speed, quality, autoQuality }))
    } catch {
      // Private browsing: settings simply last for this visit.
    }
  },
  reset: (mode) => {
    resetLive()
    const touch = window.matchMedia('(pointer: coarse)').matches
    set({ ...session, mode, touch, minimap: window.innerWidth >= 900, quality: detectQuality(), autoQuality: true, ...loadPrefs() })
  },
}))
