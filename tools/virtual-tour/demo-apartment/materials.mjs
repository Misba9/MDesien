/**
 * Material library for the demo apartment. Colours are sRGB hex, sizes are metres per
 * texture repeat. `swap` marks photographs whose grain runs sideways; `nscale` is bump strength.
 */
export const MATERIALS = {
  // architecture (names starting with "paint_" etc. are referenced by hotspot finish options)
  paint_living: { tex: 'plaster', size: [3, 3], nscale: 0.55, color: '#f3eadb', rough: 0.88, world: true },
  paint_dining: { tex: 'plaster', size: [3, 3], nscale: 0.55, color: '#f3eadb', rough: 0.88, world: true },
  paint_bedroom: { tex: 'plaster', size: [3, 3], nscale: 0.55, color: '#efe6d8', rough: 0.88, world: true },
  paint: { tex: 'plaster', size: [3, 3], nscale: 0.55, color: '#f2ebdf', rough: 0.88, world: true },
  ceiling: { tex: 'plaster', size: [3, 3], nscale: 0.55, color: '#f7f3ec', rough: 0.92, world: true },
  floor_tile: { tex: 'tile', size: [3.2, 3.2], color: '#ffffff', rough: 0.4, world: true },
  floor_oak: { tex: 'oakfloor', size: [1.7, 1.7], color: '#ffffff', rough: 0.62, nscale: 1, world: true },
  stone_dark: { tex: 'darkstone', size: [1.2, 1.2], color: '#ffffff', rough: 0.9, world: true },
  stone_bath: { tex: 'calacatta', size: [2.2, 2.2], color: '#efe9df', rough: 0.5, world: true },
  wallpaper: { tex: 'wallpaper', size: [1.25, 1.25], color: '#ffffff', rough: 0.8, world: true },
  // timber, stone
  walnut: { tex: 'walnut', size: [1.8, 1.8], color: '#ffffff', rough: 0.56, nscale: 0.9 },
  walnut_dark: { tex: 'walnut', size: [1.8, 1.8], color: '#b5a59a', rough: 0.52, nscale: 0.9 },
  marble: { tex: 'calacatta', size: [2.4, 2.4], color: '#ffffff', rough: 0.36 },
  quartz: { tex: 'calacatta', size: [2.4, 2.4], color: '#f4f0e8', rough: 0.5 },
  jali: { tex: 'jali', size: [0.3, 0.3], color: '#ffffff', rough: 0.55 },
  // kitchen
  kitchen_base: { tex: 'greywood', size: [1, 1], swap: true, color: '#8d8379', rough: 0.62, nscale: 1 },
  kitchen_wall: { color: '#f4f1ea', rough: 0.09 },
  backsplash: { color: '#40566a', rough: 0.06 },
  // joinery and soft furnishing
  lacquer_taupe: { color: '#a59382', rough: 0.14 },
  sofa_fabric: { tex: 'wool', nscale: 1, size: [0.3, 0.3], color: '#a79f94', rough: 0.95 },
  fabric: { tex: 'linen', nscale: 0.9, size: [0.3, 0.3], color: '#ffffff', rough: 0.95, vertex: true },
  boucle: { tex: 'boucle', nscale: 1.1, size: [0.34, 0.34], color: '#ffffff', rough: 1, vertex: true },
  linen: { tex: 'linen', nscale: 0.6, size: [0.27, 0.27], color: '#f3ede3', rough: 0.95 },
  leatherette: { tex: 'velvet', nscale: 0.6, size: [0.5, 0.5], color: '#b3a08d', rough: 0.72 },
  rug: { tex: 'boucle', nscale: 1.2, size: [0.42, 0.42], color: '#d8c8b0', rough: 1 },
  sheer: { tex: 'linen', nscale: 0.3, size: [0.14, 0.14], color: '#fffaf0', rough: 1, alpha: 0.72, double: true, translucent: true, noocclude: true },
  drape: { tex: 'linen', nscale: 0.8, size: [0.27, 0.27], color: '#b3a491', rough: 1, double: true, translucent: true },
  // metals, glass, generic props (tinted per vertex so they share one draw call)
  brass: { color: '#c79a56', rough: 0.24, metal: 1 },
  chrome: { color: '#dadada', rough: 0.1, metal: 1 },
  steel: { color: '#c4c2be', rough: 0.3, metal: 1 },
  black: { color: '#1d1b1a', rough: 0.42 },
  mirror: { color: '#f4f4f2', rough: 0.015, metal: 1 },
  matte: { color: '#ffffff', rough: 0.78, vertex: true },
  gloss: { color: '#ffffff', rough: 0.16, vertex: true },
  leaf: { color: '#ffffff', rough: 0.55, vertex: true, double: true },
  screen: { color: '#050506', rough: 0.07 },
  dune: { tex: 'dune', size: [1, 1], color: '#ffffff', rough: 0.2, emissive: '#ffffff', emissiveTex: true, strength: 0.55, nobake: true },
  art0: { tex: 'art0', color: '#ffffff', rough: 0.7 }, art1: { tex: 'art1', color: '#ffffff', rough: 0.7 }, art2: { tex: 'art2', color: '#ffffff', rough: 0.7 },
  glass: { color: '#dfeaea', rough: 0.02, alpha: 0.13, nobake: true, double: true },
  glass_bronze: { color: '#4a3524', rough: 0.03, alpha: 0.3, nobake: true, double: true },
  led: { color: '#000000', rough: 1, emissive: '#ffca86', strength: 5, nobake: true },
  lamp: { color: '#000000', rough: 1, emissive: '#ffe3bd', strength: 7, nobake: true },
  shade: { color: '#f3e6cf', rough: 0.9, emissive: '#ffcf94', strength: 1.1, nobake: true, double: true },
}
