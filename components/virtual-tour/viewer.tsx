'use client'

import { Canvas } from '@react-three/fiber'
import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { NeutralToneMapping, PCFShadowMap } from 'three'
import type { TourConfig } from '@/lib/virtual-tour/types'
import { live, resetLive, useTour } from './engine/store'
import { Hud } from './hud/hud'
import { LoadingScreen } from './hud/loading-screen'
import { TourScene } from './scene/tour-scene'

const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'])

/** Full-window walkthrough. Loaded on demand; nothing here runs on the server. */
export default function TourViewer({ config, onExit }: { config: TourConfig; onExit: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [fullscreen, setFullscreen] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const phase = useTour((s) => s.phase)
  const fading = useTour((s) => s.fading || s.switchingMode)

  // Reset before the canvas mounts, so a second visit starts at the front door.
  useEffect(() => {
    useTour.getState().reset(config.lighting.defaultMode)
    setMounted(true)
    return resetLive
  }, [config])

  /* ---------------- page behind the viewer ---------------- */
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const { overflow } = document.documentElement.style
    document.documentElement.style.overflow = 'hidden'
    const hidden = [...document.body.children].filter((el) => !el.hasAttribute('data-tour-root') && !el.hasAttribute('inert') && el.tagName !== 'SCRIPT')
    hidden.forEach((el) => el.setAttribute('inert', ''))
    root.current?.focus()
    return () => {
      document.documentElement.style.overflow = overflow
      hidden.forEach((el) => el.removeAttribute('inert'))
      previous?.focus?.()
    }
  }, [])

  /* ---------------- keyboard ---------------- */
  const exit = useCallback(() => {
    if (document.pointerLockElement) document.exitPointerLock()
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
    setLeaving(true)
    setTimeout(onExit, 380)
  }, [onExit])

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const s = useTour.getState()
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const inField = e.target instanceof HTMLInputElement
      if (MOVE_KEYS.has(e.code) && !(inField && e.code.startsWith('Arrow'))) {
        live.keys.add(e.code)
        if (e.code.startsWith('Arrow')) e.preventDefault()
        return
      }
      if (e.repeat) return
      if (e.code === 'Escape' && (s.panel || s.hotspot)) s.set({ panel: null, hotspot: null })
      if (s.phase === 'arriving' && ['Escape', 'Enter', 'Space'].includes(e.code)) { live.skip = true; return }
      if (s.phase !== 'exploring') return
      if (e.code === 'KeyO') { document.exitPointerLock?.(); s.set({ view: s.view === 'walk' ? 'overview' : 'walk', panel: null, hotspot: null }); return }
      if (e.code === 'KeyM') s.set({ minimap: !s.minimap })
      if (e.code === 'KeyH') { document.exitPointerLock?.(); s.set({ panel: s.panel === 'help' ? null : 'help', hotspot: null }) }
      if (e.code === 'KeyE' && live.aim) { document.exitPointerLock?.(); s.set({ hotspot: live.aim, panel: null }) }
    }
    const onUp = (e: KeyboardEvent) => live.keys.delete(e.code)
    const clear = () => live.keys.clear()
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', clear)
    document.addEventListener('visibilitychange', clear)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', clear)
      document.removeEventListener('visibilitychange', clear)
    }
  }, [])

  /* ---------------- pointer: lock, drag to look, tap ---------------- */
  const requestLock = useCallback(() => {
    const el = stage.current
    if (!el || useTour.getState().touch || document.pointerLockElement) return
    try {
      // Rejected in some embedded browsers; dragging still works there.
      const p = el.requestPointerLock?.() as unknown as Promise<void> | undefined
      p?.catch?.(() => undefined)
    } catch {
      // Same as above, older signature.
    }
  }, [])

  useEffect(() => {
    if (!mounted) return
    const el = stage.current
    if (!el) return
    let pinch = 0
    const touches = new Map<number, { x: number; y: number }>()
    const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
    const wheel = (e: WheelEvent) => { if (useTour.getState().view === 'overview') { e.preventDefault(); live.zoom += Math.max(-60, Math.min(60, e.deltaY)) * 0.0016 } }
    let drag: { id: number; x: number; y: number; moved: number } | null = null
    const ndc = (e: PointerEvent) => {
      const b = el.getBoundingClientRect()
      return [((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2] as const
    }
    const down = (e: PointerEvent) => {
      if (useTour.getState().phase === 'arriving') live.skip = true
      if (useTour.getState().phase !== 'exploring') return
      if (e.pointerType !== 'mouse') useTour.getState().set({ touch: true })
      if (document.pointerLockElement) return
      if (e.pointerType !== 'mouse') { touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touches.size === 2) pinch = spread() }
      // The newest finger always steers: a lost pointerup must never block looking around.
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }
      try { el.setPointerCapture(e.pointerId) } catch { /* pointer already released */ }
    }
    const move = (e: PointerEvent) => {
      if (document.pointerLockElement === el) {
        // Some browsers emit a huge jump right after locking; ignore it.
        if (Math.abs(e.movementX) < 300 && Math.abs(e.movementY) < 300) { live.look.x += e.movementX; live.look.y += e.movementY }
        return
      }
      ;[live.pointer.x, live.pointer.y] = ndc(e)
      if (touches.has(e.pointerId)) {
        touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (touches.size === 2 && useTour.getState().view === 'overview') {
          const d = spread()
          live.zoom += Math.log(pinch / Math.max(1, d))
          pinch = d
          drag = null
          return
        }
      }
      live.pointer.inside = e.pointerType === 'mouse'
      if (!drag || drag.id !== e.pointerId) return
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      drag.x = e.clientX
      drag.y = e.clientY
      drag.moved += Math.abs(dx) + Math.abs(dy)
      // Dragging pulls the view with the finger, like a photo sphere.
      const k = e.pointerType === 'mouse' ? 1.5 : 2.1
      live.look.x -= dx * k
      live.look.y -= dy * k
    }
    const up = (e: PointerEvent) => {
      const s = useTour.getState()
      touches.delete(e.pointerId)
      if (document.pointerLockElement === el) {
        if (live.aim) { document.exitPointerLock(); s.set({ hotspot: live.aim, panel: null }) }
        return
      }
      if (!drag || drag.id !== e.pointerId) return
      const tap = drag.moved < 8
      drag = null
      if (!tap || e.type === 'pointercancel') return
      if (s.panel || s.hotspot) { s.set({ panel: null, hotspot: null }); return }
      if (s.view === 'overview') {
        // Labels let gestures through on touch screens, so taps are matched here.
        let room: string | null = null
        let best = Infinity
        for (const [id, label] of live.labels) {
          const b = label.firstElementChild!.getBoundingClientRect()
          const d = Math.hypot(e.clientX - b.x - b.width / 2, e.clientY - b.y - b.height / 2)
          if (e.clientX > b.left - 6 && e.clientX < b.right + 6 && e.clientY > b.top - 6 && e.clientY < b.bottom + 6 && d < best) { best = d; room = id }
        }
        if (room) s.goTo(room)
        return
      }
      const hit = s.hotspots ? (live.pick?.(...ndc(e)) ?? null) : null
      if (hit) s.set({ hotspot: hit })
      else if (e.pointerType === 'mouse') requestLock()
    }
    const leave = () => { live.pointer.inside = false }
    const lockChange = () => useTour.getState().set({ locked: document.pointerLockElement === el })
    // Without this, iPhone Safari can claim the drag as a page scroll and cancel it.
    // touch-action alone is not enough: it stops applying at the canvas wrapper (overflow: hidden).
    const holdPage = (e: TouchEvent) => { if (e.cancelable) e.preventDefault() }
    el.addEventListener('touchstart', holdPage, { passive: false })
    el.addEventListener('touchmove', holdPage, { passive: false })
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('pointerleave', leave)
    document.addEventListener('pointerlockchange', lockChange)
    return () => {
      el.removeEventListener('touchstart', holdPage)
      el.removeEventListener('touchmove', holdPage)
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('pointerleave', leave)
      document.removeEventListener('pointerlockchange', lockChange)
    }
  }, [mounted, requestLock])

  /* ---------------- full screen ---------------- */
  useEffect(() => {
    const change = () => setFullscreen(document.fullscreenElement === root.current)
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
    else void root.current?.requestFullscreen?.().catch(() => undefined)
  }

  const start = () => {
    live.skip = false
    useTour.getState().set({ phase: config.player.arrival ? 'arriving' : 'exploring', panel: null })
    root.current?.focus()
    requestLock()
  }
  const retry = () => {
    useTour.getState().reset(config.lighting.defaultMode)
    setAttempt((n) => n + 1)
  }

  return createPortal(
    <div ref={root} data-tour-root tabIndex={-1} role="dialog" aria-modal="true" aria-label={`${config.title}, 3D walkthrough`} className="tour-root fixed inset-0 overscroll-none z-[200] h-dvh w-screen select-none overflow-hidden bg-[#17110d] outline-none">
      <div ref={stage} data-testid="tour-stage" className="absolute inset-0 touch-none [&_*]:touch-none">
        {mounted && (
          <Canvas
            key={attempt}
            shadows={{ type: PCFShadowMap }}
            dpr={1}
            gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: NeutralToneMapping, stencil: false }}
            camera={{ fov: config.player.fov ?? 64, near: 0.04, far: 400 }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener('webglcontextlost', (e) => {
                e.preventDefault()
                // R3F forces a context loss while unmounting; only report real ones.
                if (gl.domElement.isConnected) useTour.getState().set({ phase: 'error', error: 'The graphics device was reset' })
              })
            }}
          >
            <TourScene config={config} />
          </Canvas>
        )}
      </div>

      <motion.div aria-hidden initial={false} animate={{ opacity: fading || leaving ? 1 : 0 }} transition={{ duration: 0.22 }} className={`pointer-events-none absolute inset-0 bg-[#17110d] ${leaving ? 'z-50' : ''}`} />

      {(phase === 'exploring' || phase === 'arriving') && (
        <Hud config={config} fullscreen={fullscreen} canFullscreen={typeof document !== 'undefined' && document.fullscreenEnabled} onFullscreen={toggleFullscreen} onExit={exit} />
      )}
      <AnimatePresence>
        {(phase === 'loading' || phase === 'ready' || phase === 'error') && (
          <LoadingScreen key="loading" config={config} onStart={start} onExit={exit} onRetry={retry} />
        )}
      </AnimatePresence>
    </div>,
    document.body,
  )
}
