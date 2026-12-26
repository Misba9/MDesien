/**
 * Configuration contract for a walkthrough property.
 * One JSON file per property: public/walkthroughs/<id>/config.json
 *
 * World units are metres, Y is up, the finished floor is at y = 0.
 * Yaw is in degrees: 0 looks towards -Z, positive turns left (towards -X).
 */
export type Vec3 = [number, number, number]

export type TourRoom = {
  id: string
  label: string
  /** Footprint on the floor plan: [minX, minZ, maxX, maxZ]. */
  bounds: [number, number, number, number]
  height?: number
  /** Height of this room's finished floor. 0 for the ground level; set it for upper storeys. */
  floor?: number
  /** Safe standing position used by the room menu and the minimap. */
  spawn: { position: [number, number]; y?: number; yaw: number }
  /** Hide from menus (for example an arrival lobby). */
  hidden?: boolean
  note?: string
}

export type TourFinish = {
  label: string
  /** sRGB hex. Multiplies the material's base colour texture. */
  color: string
  roughness?: number
}

export type TourHotspot = {
  id: string
  room: string
  title: string
  category: 'Furniture' | 'Material' | 'Lighting' | 'Joinery' | 'Finish' | 'Feature'
  position: Vec3
  /** Optional clickable volume, so the object itself can be clicked: [min, max]. */
  bounds?: [Vec3, Vec3]
  description: string
  specs?: { label: string; value: string }[]
  /** Swappable finishes for one or more named materials in the GLB. */
  finishes?: { materials: string[]; options: TourFinish[] }
}

export type TourLightingMode = {
  label: string
  /** Baked irradiance map on UV1. Omit for models without baked lighting. */
  lightmap?: string
  /** Smaller lightmap for the low quality preset. */
  lightmapLow?: string
  /** Larger lightmap for the high and ultra presets. */
  lightmapHigh?: string
  /** Equirectangular image seen through the windows. */
  backdrop?: string
  /** Smaller backdrop for the low and medium presets. */
  backdropLow?: string
  backdropIntensity?: number
  exposure?: number
  /** Exposure multiplier per room id. The camera adapts to it while walking, as eyes do. */
  roomExposure?: Record<string, number>
  /** Light comes mostly from lamps, so visitors may change the lamp colour. */
  lamps?: boolean
  sun?: { direction: Vec3; color: string; intensity: number }
  /** Ambient level for models without a lightmap. */
  ambient?: number
}

export type TourAnimation = {
  node: string
  type: 'spin'
  /** Radians per second around Y. */
  speed: number
}

export type TourConfig = {
  id: string
  /** `demo` shows the concept notice; `property` is a real project model. */
  kind: 'demo' | 'property'
  title: string
  tagline?: string
  description: string
  disclaimer?: string
  poster: string
  metadata: { label: string; value: string }[]
  model: {
    src: string
    /** Download size in bytes. Keeps progress accurate when the server omits it. */
    bytes?: number
    scale?: number
    position?: Vec3
    rotationY?: number
  }
  collision: {
    /** Node holding simplified collision geometry. Falls back to all visible meshes. */
    node?: string
    radius: number
    height: number
    gravity: number
  }
  player: {
    start: { position: Vec3; yaw: number; pitch?: number }
    /** Optional entrance move: the visitor glides from here to `start`. */
    arrival?: { position: Vec3; yaw: number; door?: { node: string; openAngle: number } }
    eyeHeight: number
    /** Metres per second. */
    speed: number
    fov?: number
  }
  lighting: {
    /** Lightmap value represented by white. */
    lightmapRange?: number
    defaultMode: string
    modes: Record<string, TourLightingMode>
  }
  rooms: TourRoom[]
  hotspots?: TourHotspot[]
  animations?: TourAnimation[]
  /** Wall rectangles for the minimap: [minX, minZ, maxX, maxZ] or with the storey's floor height appended. */
  floorplan?: { walls?: ([number, number, number, number] | [number, number, number, number, number])[] }
  /** Images shown when WebGL is unavailable. */
  gallery?: { src: string; alt: string }[]
}

/** Feet height of a visitor standing at the room's spawn point. */
export function spawnY(room: TourRoom) {
  return room.spawn.y ?? room.floor ?? 0
}

/** Room at a feet position. Where storeys overlap in plan, the nearest floor below wins. */
export function roomAt(rooms: TourRoom[], x: number, y: number, z: number): TourRoom | undefined {
  let best: TourRoom | undefined
  for (const r of rooms) {
    const [x0, z0, x1, z1] = r.bounds
    if (x < x0 || x > x1 || z < z0 || z > z1) continue
    if ((r.floor ?? 0) > y + 0.6) continue
    if (!best || (r.floor ?? 0) > (best.floor ?? 0)) best = r
  }
  return best
}

export function roomDimensions(room: TourRoom) {
  const [x0, z0, x1, z1] = room.bounds
  const w = x1 - x0
  const l = z1 - z0
  return {
    width: w,
    length: l,
    area: w * l,
    metric: `${w.toFixed(1)} × ${l.toFixed(1)} m`,
    imperial: `${feet(w)} × ${feet(l)}`,
    areaSqft: Math.round(w * l * 10.7639),
  }
}

function feet(metres: number) {
  const inches = Math.round(metres * 39.3701)
  return `${Math.floor(inches / 12)}′${inches % 12}″`
}
