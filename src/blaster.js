import * as T from 'three'
import { group, mesh, ring, box, drum, lit, glow, batch, texture } from './shapes.js'

export function makeBlaster(scene) {
  const gun = group(scene)
  const dark = 0x0c1024,
    metal = 0x343952,
    white = 0xd9ebff,
    aqua = 0x00cacf,
    light = lit(0x40fff4),
    yellow = 0xffac00
  const tube = (color, z, r, length, y = 0) => {
    const obj = drum(gun, color, 0, y, z, r, length, r, 32)
    obj.rotation.x = Math.PI / 2
    return obj
  }
  tube(dark, -1.16, 0.265, 1.38)
  for (const [z, c, r, w] of [
    [-1.84, dark, 0.335, 0.19],
    [-1.71, aqua, 0.35, 0.1],
    [-1.62, metal, 0.326, 0.08],
    [-1.5, dark, 0.33, 0.14],
    [-1.4, light, 0.31, 0.07],
    [-1.29, metal, 0.356, 0.13],
    [-1.14, white, 0.402, 0.19],
    [-1, dark, 0.414, 0.1],
    [-0.7, aqua, 0.38, 0.58],
    [-0.46, light, 0.39, 0.06],
    [-0.3, dark, 0.445, 0.24],
  ])
    tube(c, z, r, w)
  box(gun, dark, 0, 0.354, -1.48, 0.14, 0.16, 0.25, 0.035)
  box(gun, light, 0, 0.39, -1.346, 0.055, 0.062, 0.03)
  box(gun, white, 0, -0.12, -0.12, 0.97, 0.89, 1.46, 0.19)
  box(gun, dark, 0, -0.34, -0.05, 1.02, 0.66, 1.29, 0.18)
  box(gun, metal, 0, -0.06, 0.53, 0.9, 0.72, 0.31, 0.11)
  for (const s of [-1, 1]) {
    box(gun, aqua, s * 0.448, -0.03, -0.11, 0.13, 0.5, 0.89, 0.06)
    for (let i = 0; i < 3; i++) {
      box(gun, dark, s * 0.52, -0.035, -0.32 + i * 0.158, 0.04, 0.26, 0.077, 0.019).rotation.x = 0.32
    }
    box(gun, yellow, s * 0.453, -0.034, 0.33, 0.16, 0.54, 0.115, 0.035)
    box(gun, dark, s * 0.365, 0.24, -0.05, 0.14, 0.185, 1.14, 0.048)
    box(gun, light, s * 0.37, 0.34, -0.04, 0.052, 0.02, 0.63)
  }
  // A luminous gel cartridge and bolted retaining collars.
  tube(dark, 0.04, 0.303, 1.08, 0.333)
  tube(aqua, 0.03, 0.287, 0.86, 0.406)
  tube(light, 0.03, 0.271, 0.84, 0.438)
  for (const z of [-0.44, 0.47]) {
    tube(dark, z, 0.345, 0.154, 0.4)
    tube(metal, z - 0.024, 0.355, 0.065, 0.4)
    tube(white, z + 0.071, 0.348, 0.058, 0.4)
  }
  for (let i = 0; i < 5; i++) {
    const bar = ring(gun, aqua, 0, 0.427, -0.29 + i * 0.157, 0.283, 0.012)
    bar.rotation.y = -0.12
  }
  tube(dark, 0.602, 0.298, 0.147, 0.4)
  tube(aqua, 0.68, 0.228, 0.032, 0.4)
  tube(dark, 0.71, 0.19, 0.04, 0.4)
  const badge = texture(128, 128, (c) => {
    c.fillStyle = '#0b1024'
    c.fillRect(0, 0, 128, 128)
    c.fillStyle = '#40fff6'
    c.font = 'bold 112px Arial'
    c.textAlign = 'center'
    c.fillText('∞', 64, 100)
  })
  mesh(gun, new T.PlaneGeometry(0.254, 0.254), new T.MeshBasicMaterial({ map: badge }), 0, 0.4, 0.735)
  batch(gun)
  const flash = glow(gun, 0x3dffff, 0, 0, -2.08, 2, 0)
  return { gun, flash }
}
