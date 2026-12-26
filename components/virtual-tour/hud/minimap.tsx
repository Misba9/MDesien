'use client'

import { useEffect, useMemo, useRef } from 'react'
import { roomDimensions, type TourConfig } from '@/lib/virtual-tour/types'
import { live, useTour } from '../engine/store'

const SHORT: Record<string, string> = { 'Dining & Entrance': 'Dining', 'Master Bedroom': 'Master', 'Living Room': 'Living', 'Pooja Room': 'Pooja' }

/** Plan of the property. Every room is a button that moves the visitor there. */
export function Minimap({ config }: { config: TourConfig }) {
  const current = useTour((s) => s.room)
  const goTo = useTour((s) => s.goTo)
  const marker = useRef<SVGGElement>(null)
  // Villas: show the storey the visitor is on.
  const floor = config.rooms.find((r) => r.id === current)?.floor ?? 0
  const rooms = useMemo(() => config.rooms.filter((r) => !r.hidden && Math.abs((r.floor ?? 0) - floor) < 1.2), [config, floor])
  const view = useMemo(() => {
    const b = [Infinity, Infinity, -Infinity, -Infinity]
    for (const r of rooms) {
      b[0] = Math.min(b[0], r.bounds[0]); b[1] = Math.min(b[1], r.bounds[1])
      b[2] = Math.max(b[2], r.bounds[2]); b[3] = Math.max(b[3], r.bounds[3])
    }
    const p = 0.35
    return { x: b[0] - p, y: b[1] - p, w: b[2] - b[0] + p * 2, h: b[3] - b[1] + p * 2 }
  }, [rooms])

  useEffect(() => {
    let raf = 0
    const tick = () => {
      marker.current?.setAttribute('transform', `translate(${live.position.x.toFixed(3)} ${live.position.z.toFixed(3)}) rotate(${((-live.yaw * 180) / Math.PI).toFixed(1)})`)
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <svg
      viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
      className="pointer-events-auto block w-full"
      role="group"
      aria-label={`Floor plan of ${config.title}`}
    >
      {rooms.map((r) => {
        const [x0, z0, x1, z1] = r.bounds
        const active = r.id === current
        const w = x1 - x0
        const label = SHORT[r.label] ?? r.label
        const size = Math.min(0.5, (w * 1.55) / label.length)
        return (
          <g
            key={r.id}
            role="button"
            tabIndex={0}
            aria-label={`Go to ${r.label}, ${roomDimensions(r).metric}`}
            className="group cursor-pointer outline-none"
            onClick={() => goTo(r.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goTo(r.id) }
            }}
          >
            <rect
              x={x0} y={z0} width={w} height={z1 - z0}
              className={active ? 'fill-[#c79a56]/55' : 'fill-ivory/8 transition-colors group-hover:fill-ivory/25 group-focus-visible:fill-ivory/30'}
              stroke="#f2ede4" strokeOpacity={0.22} strokeWidth={0.03}
            />
            <text x={(x0 + x1) / 2} y={(z0 + z1) / 2} dy="0.35em" textAnchor="middle" fontSize={size} className="pointer-events-none select-none fill-ivory">
              {label}
            </text>
          </g>
        )
      })}
      <g className="pointer-events-none">
        {config.floorplan?.walls?.filter((w) => Math.abs((w[4] ?? 0) - floor) < 1.2).map(([x0, z0, x1, z1], i) => (
          <rect key={i} x={x0} y={z0} width={x1 - x0} height={z1 - z0} fill="#f2ede4" fillOpacity={0.85} />
        ))}
      </g>
      <g ref={marker} className="pointer-events-none">
        <path d="M0 0 L-0.95 -1.75 A2 2 0 0 1 0.95 -1.75 Z" fill="#fff6e6" fillOpacity={0.28} />
        <circle r={0.25} fill="#ffffff" stroke="#8c5a32" strokeWidth={0.12} />
      </g>
    </svg>
  )
}
