'use client'

import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { live } from '../engine/store'

const R = 46

/** On-screen stick: walk on the left, look on the right. Writes straight to `live`, so moving it never re-renders React. */
export function Joystick({ kind }: { kind: 'walk' | 'look' }) {
  const out = kind === 'walk' ? live.stick : live.turn
  // Where the thumb landed. Measuring from here avoids drift when it lands off-centre.
  const origin = useRef({ x: 0, y: 0 })
  const knob = useRef<HTMLDivElement>(null)
  const id = useRef<number | null>(null)

  const release = () => {
    id.current = null
    out.x = out.y = 0
    if (knob.current) knob.current.style.transform = 'translate(0px, 0px)'
  }
  useEffect(() => () => { out.x = out.y = 0 }, [out])

  const move = (e: React.PointerEvent) => {
    if (id.current !== e.pointerId) return
    let x = e.clientX - origin.current.x
    let y = e.clientY - origin.current.y
    const l = Math.hypot(x, y)
    if (l > R) { x *= R / l; y *= R / l }
    if (knob.current) knob.current.style.transform = `translate(${x}px, ${y}px)`
    // Small dead zone, then a gentle curve for slow, precise steps.
    const m = Math.min(1, l / R)
    const amount = m < 0.12 ? 0 : ((m - 0.12) / 0.88) ** 1.4
    out.x = l ? (x / Math.min(l, R)) * amount : 0
    out.y = l ? (-y / Math.min(l, R)) * amount : 0
  }

  return (
    <div
      role="application"
      aria-label={kind === 'walk' ? 'Walk stick. Drag to move.' : 'Look stick. Drag up, down or sideways to look around.'}
      data-testid={`tour-stick-${kind}`}
      className={cn(
        'pointer-events-auto absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] flex size-32 touch-none items-center justify-center rounded-full border border-ivory/35 bg-espresso/35 backdrop-blur-sm',
        kind === 'walk' ? 'left-[max(1.25rem,env(safe-area-inset-left))]' : 'right-[max(1.25rem,env(safe-area-inset-right))]',
      )}
      onPointerDown={(e) => { id.current = e.pointerId; origin.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); move(e) }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <div ref={knob} className="flex size-14 items-center justify-center rounded-full border border-ivory/60 bg-ivory/85 text-espresso shadow-lg">
        <span className="text-xs font-medium">{kind === 'walk' ? 'Walk' : 'Look'}</span>
      </div>
    </div>
  )
}
