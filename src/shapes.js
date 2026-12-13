import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function add(parent, obj, x = 0, y = 0, z = 0) {
  parent.add(obj)
  obj.position.set(x, y, z)
  return obj
}
export const group = (parent, ...xyz) => add(parent, new T.Group(), ...xyz)
const materials = new Map()
function paint(color) {
  if (color.isMaterial) return color
  if (!materials.has(color)) {
    const mat = new T.MeshPhongMaterial({ color, shininess: 48, specular: 0x484464 })
    mat.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
        outgoingLight+=rim*vec3(.25,.18,.52);
        #include <opaque_fragment>`,
      )
    }
    materials.set(color, mat)
  }
  return materials.get(color)
}
const flat = new Map()
export function lit(color) {
  if (!flat.has(color)) flat.set(color, new T.MeshBasicMaterial({ color }))
  return flat.get(color)
}
export function mesh(p, geo, c, ...xyz) {
  return add(p, new T.Mesh(geo, paint(c)), ...xyz)
}
const sphere = new T.SphereGeometry(1, 36, 22)
const small = new T.SphereGeometry(1, 16, 10)
export function ball(p, c, x, y, z, w, h = w, d = w) {
  const m = mesh(p, w > 0.54 ? sphere : small, c, x, y, z)
  m.scale.set(w, h, d)
  return m
}
export function box(p, c, x, y, z, w, h, d, r = 0) {
  return mesh(p, r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), c, x, y, z)
}
export function drum(p, c, x, y, z, r, h, top = r, n = 32) {
  return mesh(p, new T.CylinderGeometry(top, r, h, n), c, x, y, z)
}
export function ring(p, c, x, y, z, r, t) {
  return mesh(p, new T.TorusGeometry(r, t, 10, 48), c, x, y, z)
}
export function texture(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
let halo
export function glow(p, c, x, y, z, size, opacity = 0.6) {
  halo ??= texture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [pos, a] of [
      [0, 1],
      [0.12, 0.75],
      [0.32, 0.3],
      [0.66, 0.065],
      [1, 0],
    ])
      g.addColorStop(pos, 'rgba(255,255,255,' + a + ')')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  })
  const m = new T.SpriteMaterial({
    map: halo,
    color: c,
    opacity,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const s = add(p, new T.Sprite(m), x, y, z)
  s.scale.setScalar(size)
  return s
}
// Bake stationary pieces in local coordinates, keeping animated groups independent.
export function batch(root) {
  const groups = new Map()
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert()
  root.traverse((obj) => {
    if (!obj.isMesh) return
    const mat = obj.material
    if (!groups.has(mat)) groups.set(mat, [])
    groups.get(mat).push(obj)
  })
  for (const [mat, parts] of groups) {
    if (parts.length < 2) continue
    const geometries = parts.map((part) => {
      const g = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone()
      part.removeFromParent()
      return g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, part.matrixWorld))
    })
    mesh(root, mergeGeometries(geometries), mat)
  }
}
