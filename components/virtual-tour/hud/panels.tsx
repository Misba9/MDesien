'use client'

import { X } from 'lucide-react'
import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { roomDimensions, type TourConfig } from '@/lib/virtual-tour/types'
import { detectQuality, LAMPS, useTour, type Lamp, type Quality } from '../engine/store'
import { glass, IconButton, Label, Segments, Slider } from './controls'

const ease = [0.22, 1, 0.36, 1] as const

/** Side sheet on wide screens, bottom sheet on phones held upright. */
export function Sheet({ title, eyebrow, onClose, children }: { title: string; eyebrow: string; onClose: () => void; children: ReactNode }) {
  return (
    <motion.section
      role="dialog"
      aria-label={title}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.28, ease }}
      className={cn(
        glass,
        'pointer-events-auto absolute z-20 flex flex-col bg-espresso/85',
        'inset-x-0 bottom-0 max-h-[62%] pb-[env(safe-area-inset-bottom)]',
        'sm:inset-x-auto sm:bottom-4 sm:right-[max(1rem,env(safe-area-inset-right))] sm:top-20 sm:max-h-none sm:w-[21rem] sm:self-start sm:pb-0 landscape:max-sm:left-auto landscape:max-sm:top-0 landscape:max-sm:max-h-none landscape:max-sm:w-80',
      )}
    >
      <header className="flex items-start justify-between gap-4 pl-5 pt-4">
        <div>
          <Label>{eyebrow}</Label>
          <h2 className="mt-1.5 font-serif text-2xl font-light leading-tight">{title}</h2>
        </div>
        <IconButton label="Close panel" onClick={onClose} className="-mt-1 mr-1">
          <X className="size-4" />
        </IconButton>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 pt-4">{children}</div>
    </motion.section>
  )
}

export function RoomsPanel({ config }: { config: TourConfig }) {
  const current = useTour((s) => s.room)
  const goTo = useTour((s) => s.goTo)
  const set = useTour((s) => s.set)
  return (
    <Sheet eyebrow="Go to" title="Rooms" onClose={() => set({ panel: null })}>
      <ul className="-mx-5 border-t border-ivory/15">
        {config.rooms.filter((r) => !r.hidden).map((r) => {
          const d = roomDimensions(r)
          return (
            <li key={r.id} className="border-b border-ivory/15">
              <button
                type="button"
                onClick={() => goTo(r.id)}
                aria-current={r.id === current || undefined}
                className="flex min-h-14 w-full items-center justify-between gap-4 px-5 py-2.5 text-left outline-none transition-colors hover:bg-ivory/10 focus-visible:bg-ivory/15"
              >
                <span className="font-serif text-lg">{r.label}</span>
                <span className="text-right text-xs tabular-nums text-ivory/60">
                  {r.id === current ? <span className="text-[#e0b878]">You are here</span> : d.metric}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}

export function SettingsPanel({ config }: { config: TourConfig }) {
  const s = useTour()
  const value = s.autoQuality ? 'auto' : s.quality
  return (
    <Sheet eyebrow="Walkthrough" title="Settings" onClose={() => s.set({ panel: null })}>
      <div className="space-y-7">
        <Slider label="Look sensitivity" value={s.sensitivity} min={0.3} max={2} onChange={(v) => s.savePrefs({ sensitivity: v })} />
        <Slider label="Walking speed" value={s.speed} min={0.5} max={2} onChange={(v) => s.savePrefs({ speed: v })} />
        <div>
          <p className="mb-3 text-sm">Picture quality</p>
          <Segments<Quality | 'auto'>
            label="Picture quality"
            value={value}
            options={[{ value: 'auto', label: 'Auto' }, { value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }, { value: 'ultra', label: 'Ultra' }]}
            onChange={(v) => s.savePrefs(v === 'auto' ? { quality: detectQuality(), autoQuality: true } : { quality: v, autoQuality: false })}
          />
          <p className="mt-2.5 text-xs leading-relaxed text-ivory/60">Auto suits this device and steps down if movement becomes uneven. Ultra needs a strong graphics card.</p>
        </div>
        <div>
          <p className="mb-3 text-sm">Lamp colour</p>
          {config.lighting.modes[s.mode]?.lamps ? (
            <Segments<Lamp> label="Lamp colour" value={s.lamp} options={(Object.keys(LAMPS) as Lamp[]).map((v) => ({ value: v, label: LAMPS[v].label }))} onChange={(lamp) => s.set({ lamp })} />
          ) : (
            <p className="text-xs leading-relaxed text-ivory/60">Switch to evening light to compare lamp colours.</p>
          )}
        </div>
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 text-sm">
          Show detail markers
          <input type="checkbox" checked={s.hotspots} onChange={(e) => s.set({ hotspots: e.target.checked })} className="size-5 accent-[#c79a56]" />
        </label>
      </div>
    </Sheet>
  )
}

const Key = ({ children }: { children: ReactNode }) => (
  <kbd className="inline-flex h-7 min-w-7 items-center justify-center border border-ivory/35 px-1.5 font-sans text-xs">{children}</kbd>
)

export function HelpPanel() {
  const set = useTour((s) => s.set)
  const touch = useTour((s) => s.touch)
  const rows: [ReactNode, string][] = touch
    ? [['Walk stick', 'Move around'], ['Look stick', 'Look up, down and sideways'], ['Drag anywhere', 'Look around'], ['Tap a marker', 'See details and finishes'], ['Tap the plan', 'Go to a room']]
    : [
        [<><Key>W</Key><Key>A</Key><Key>S</Key><Key>D</Key></>, 'Walk (arrow keys also work)'],
        ['Mouse', 'Look around'],
        ['Click', 'Capture the mouse, or open the item you are looking at'],
        [<Key key="s">Shift</Key>, 'Walk faster'],
        [<Key key="e">E</Key>, 'Open details'],
        [<Key key="m">M</Key>, 'Show or hide the plan'],
        [<Key key="o">O</Key>, 'See the home from above'],
        [<Key key="x">Esc</Key>, 'Release the mouse'],
      ]
  return (
    <Sheet eyebrow="How to move" title="Controls" onClose={() => set({ panel: null })}>
      <dl className="space-y-4">
        {rows.map(([k, v]) => (
          <div key={v} className="grid grid-cols-[8.5rem_1fr] items-center gap-3 text-sm">
            <dt className="flex flex-wrap gap-1 text-ivory">{k}</dt>
            <dd className="leading-snug text-ivory/70">{v}</dd>
          </div>
        ))}
      </dl>
      {!touch && <p className="mt-6 text-xs leading-relaxed text-ivory/60">You can also hold the mouse button and drag to look around.</p>}
    </Sheet>
  )
}

export function HotspotPanel({ config, id }: { config: TourConfig; id: string }) {
  const h = config.hotspots?.find((x) => x.id === id)
  const chosen = useTour((s) => s.finishes[id])
  const setFinish = useTour((s) => s.setFinish)
  const set = useTour((s) => s.set)
  if (!h) return null
  const active = chosen?.label ?? h.finishes?.options[0].label
  return (
    <Sheet eyebrow={h.category} title={h.title} onClose={() => set({ hotspot: null })}>
      <p className="text-sm leading-relaxed text-ivory/80">{h.description}</p>
      {h.finishes && (
        <div className="mt-6">
          <p className="text-sm">
            Finish <span className="text-ivory/60">{active}</span>
          </p>
          <div role="radiogroup" aria-label={`${h.title} finish`} className="mt-3 flex flex-wrap gap-2.5">
            {h.finishes.options.map((o) => (
              <button
                key={o.label}
                type="button"
                role="radio"
                aria-checked={o.label === active}
                aria-label={o.label}
                title={o.label}
                onClick={() => setFinish(id, o)}
                style={{ backgroundColor: o.color }}
                className={cn('size-11 border border-ivory/30 outline-offset-2 transition-[outline-color] focus-visible:outline-2 focus-visible:outline-ivory', o.label === active ? 'outline-2 outline-[#e0b878]' : 'outline-2 outline-transparent hover:outline-ivory/40')}
              />
            ))}
          </div>
        </div>
      )}
      {h.specs && h.specs.length > 0 && (
        <dl className="mt-6 border-t border-ivory/15">
          {h.specs.map((s) => (
            <div key={s.label} className="flex justify-between gap-6 border-b border-ivory/15 py-2.5 text-sm">
              <dt className="shrink-0 text-ivory/60">{s.label}</dt>
              <dd className="text-right">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </Sheet>
  )
}
