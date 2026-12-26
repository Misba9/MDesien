'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { HelpCircle, LayoutList, Map as MapIcon, Maximize, Minimize, Moon, Settings2, Sun, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { roomDimensions, type TourConfig } from '@/lib/virtual-tour/types'
import { live, useTour } from '../engine/store'
import { glass, IconButton } from './controls'
import { Joystick } from './joystick'
import { Minimap } from './minimap'
import { HelpPanel, HotspotPanel, RoomsPanel, SettingsPanel } from './panels'

type HudProps = {
  config: TourConfig
  fullscreen: boolean
  canFullscreen: boolean
  onFullscreen: () => void
  onExit: () => void
}

export function Hud({ config, fullscreen, canFullscreen, onFullscreen, onExit }: HudProps) {
  const { panel, minimap, hotspot, mode, touch, room: roomId, roomInfo, locked, phase, set } = useTour()
  const room = config.rooms.find((r) => r.id === roomId)
  const modes = Object.entries(config.lighting.modes)
  const exploring = phase === 'exploring'
  const sheet = panel !== null || hotspot !== null
  const toggle = (p: typeof panel) => set({ panel: panel === p ? null : p, hotspot: null })
  const nextMode = modes[(modes.findIndex(([id]) => id === mode) + 1) % modes.length]

  return (
    <div className="pointer-events-none absolute inset-0 text-ivory">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-espresso/45 to-transparent" />

      {/* Title, room and plan */}
      <div className="absolute left-[max(1rem,env(safe-area-inset-left))] top-[max(1rem,env(safe-area-inset-top))] max-w-[calc(100%-9rem)] sm:left-6 sm:top-5">
        <p className="truncate text-[10px] uppercase tracking-[0.24em] text-ivory/75 [text-shadow:0_1px_6px_rgb(0_0_0/.5)]">{config.title}</p>
        {room && exploring && (
          <button
            type="button"
            onClick={() => set({ roomInfo: !roomInfo })}
            aria-expanded={roomInfo}
            className="pointer-events-auto mt-0.5 min-h-9 text-left font-serif text-2xl font-light outline-none [text-shadow:0_1px_10px_rgb(0_0_0/.55)] focus-visible:underline"
          >
            {room.label}
          </button>
        )}
        <AnimatePresence>
          {room && roomInfo && exploring && (
            <motion.dl initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={cn(glass, 'mt-2 grid w-60 grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 px-4 py-3 text-sm')}>
              <dt className="text-ivory/60">Size</dt><dd className="text-right tabular-nums">{roomDimensions(room).metric}</dd>
              <dt className="text-ivory/60">Imperial</dt><dd className="text-right tabular-nums">{roomDimensions(room).imperial}</dd>
              <dt className="text-ivory/60">Area</dt><dd className="text-right tabular-nums">{roomDimensions(room).areaSqft} sq ft</dd>
              {room.height && <><dt className="text-ivory/60">Ceiling</dt><dd className="text-right tabular-nums">{room.height.toFixed(2)} m</dd></>}
            </motion.dl>
          )}
        </AnimatePresence>
        {touch && minimap && exploring && !roomInfo && (
          <div className={cn(glass, 'mt-2 w-44 p-2 landscape:w-40')}><Minimap config={config} /></div>
        )}
      </div>

      {!touch && minimap && exploring && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={cn(glass, 'absolute bottom-6 left-6 w-60 p-2.5')}>
          <Minimap config={config} />
        </motion.div>
      )}

      {/* Toolbar */}
      <div className="absolute right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.75rem,env(safe-area-inset-top))] flex gap-2 max-sm:portrait:flex-col-reverse max-sm:portrait:items-end sm:right-6 sm:top-4">
        <div className={cn(glass, 'flex max-sm:portrait:flex-col')} role="toolbar" aria-label="Walkthrough tools">
          {exploring && (
            <>
              <IconButton label="Rooms" active={panel === 'rooms'} onClick={() => toggle('rooms')}><LayoutList className="size-[18px]" strokeWidth={1.5} /></IconButton>
              <IconButton label={minimap ? 'Hide floor plan' : 'Show floor plan'} active={minimap} onClick={() => set({ minimap: !minimap })}><MapIcon className="size-[18px]" strokeWidth={1.5} /></IconButton>
              {modes.length > 1 && (
                <IconButton label={`Switch to ${nextMode[1].label.toLowerCase()} light`} onClick={() => set({ mode: nextMode[0] })}>
                  {mode === 'evening' ? <Moon className="size-[18px]" strokeWidth={1.5} /> : <Sun className="size-[18px]" strokeWidth={1.5} />}
                </IconButton>
              )}
            </>
          )}
          <IconButton label="Settings" active={panel === 'settings'} onClick={() => toggle('settings')}><Settings2 className="size-[18px]" strokeWidth={1.5} /></IconButton>
          <IconButton label="Controls and help" active={panel === 'help'} onClick={() => toggle('help')}><HelpCircle className="size-[18px]" strokeWidth={1.5} /></IconButton>
          {canFullscreen && (
            <IconButton label={fullscreen ? 'Leave full screen' : 'Full screen'} onClick={onFullscreen}>
              {fullscreen ? <Minimize className="size-[18px]" strokeWidth={1.5} /> : <Maximize className="size-[18px]" strokeWidth={1.5} />}
            </IconButton>
          )}
        </div>
        <div className={glass}>
          <IconButton label="Exit walkthrough" onClick={onExit}><X className="size-5" strokeWidth={1.5} /></IconButton>
        </div>
      </div>

      {exploring && <Markers config={config} />}
      {exploring && !touch && <Crosshair config={config} locked={locked} />}
      {touch && exploring && !sheet && <><Joystick kind="walk" /><Joystick kind="look" /><TouchHint /></>}
      {exploring && <RoomToast label={room?.label} />}
      {exploring && !touch && !locked && !sheet && (
        <p className={cn(glass, 'absolute bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap px-4 py-2.5 text-xs')}>
          Click to look around, <span className="font-medium">W A S D</span> to walk
        </p>
      )}

      <AnimatePresence mode="wait">
        {panel === 'rooms' && <RoomsPanel key="rooms" config={config} />}
        {panel === 'settings' && <SettingsPanel key="settings" />}
        {panel === 'help' && <HelpPanel key="help" />}
        {!panel && hotspot && <HotspotPanel key={hotspot} config={config} id={hotspot} />}
      </AnimatePresence>
    </div>
  )
}

/** Shown for the first few seconds on touch screens, where nothing else says the view can be dragged. */
function TouchHint() {
  const [shown, setShown] = useState(() => !live.hinted)
  useEffect(() => {
    if (live.hinted) return
    const t = setTimeout(() => { live.hinted = true; setShown(false) }, 7000)
    return () => clearTimeout(t)
  }, [])
  return (
    <AnimatePresence>
      {shown && (
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={cn(glass, 'absolute bottom-48 left-1/2 -translate-x-1/2 whitespace-nowrap px-4 py-2.5 text-sm landscape:bottom-6')}>
          Drag anywhere to look around
        </motion.p>
      )}
    </AnimatePresence>
  )
}

/** Room name that appears briefly on entry. */
function RoomToast({ label }: { label?: string }) {
  const [shown, setShown] = useState<string | null>(null)
  useEffect(() => {
    if (!label) return
    setShown(label)
    const t = setTimeout(() => setShown(null), 1900)
    return () => clearTimeout(t)
  }, [label])
  return (
    <div aria-live="polite" className="absolute inset-x-0 top-[20%] text-center">
      <AnimatePresence mode="wait">
        {shown && (
          <motion.p key={shown} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }} className="font-serif text-4xl font-light [text-shadow:0_2px_22px_rgb(0_0_0/.6)] sm:text-5xl">
            {shown}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

function Markers({ config }: { config: TourConfig }) {
  const set = useTour((s) => s.set)
  return (
    <>
      {config.hotspots?.map((h) => (
        <button
          key={h.id}
          type="button"
          data-show="0"
          data-hotspot={h.id}
          ref={(el) => { if (el) live.markers.set(h.id, el); else live.markers.delete(h.id) }}
          onClick={() => { document.exitPointerLock?.(); set({ hotspot: h.id, panel: null }) }}
          aria-label={`${h.title}: view details`}
          className="group pointer-events-none invisible absolute left-0 top-0 opacity-0 outline-none transition-[opacity,visibility] duration-300 data-[show='1']:pointer-events-auto data-[show='1']:visible data-[show='1']:opacity-100"
        >
          <span className="absolute -left-5 -top-5 flex size-10 items-center justify-center">
            <span className="flex size-4 items-center justify-center rounded-full border border-white/90 bg-espresso/30 shadow-[0_0_8px_rgb(0_0_0/.35)] transition-transform duration-200 group-hover:scale-150 group-focus-visible:scale-150 group-data-[aim='1']:scale-150">
              <span className="size-1.5 rounded-full bg-white" />
            </span>
          </span>
        </button>
      ))}
    </>
  )
}

function Crosshair({ config, locked }: { config: TourConfig; locked: boolean }) {
  const label = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    let raf = 0
    let last: string | null | undefined
    const tick = () => {
      if (live.aim !== last && label.current) {
        last = live.aim
        const h = config.hotspots?.find((x) => x.id === last)
        label.current.textContent = h ? h.title : ''
        label.current.style.opacity = h ? '1' : '0'
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [config])
  if (!locked) return null
  return (
    <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 flex-col items-center">
      <span className="-mt-[3px] size-1.5 rounded-full bg-white/90 shadow-[0_0_4px_rgb(0_0_0/.6)]" />
      <p ref={label} className="mt-4 whitespace-nowrap bg-espresso/75 px-3 py-1.5 text-xs opacity-0 transition-opacity" />
    </div>
  )
}
