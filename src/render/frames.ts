import atlasImage from '../assets/atlas.png'
import atlasData from '../assets/atlas.json'
import type { Entity } from '../engine/types'

interface Frame { readonly frame: { readonly x: number; readonly y: number; readonly w: number; readonly h: number } }

export const ATLAS_IMAGE: string = atlasImage
export const ATLAS_DATA = atlasData
const frames = atlasData.frames as Record<string, Frame>
const { w: sheetW, h: sheetH } = atlasData.meta.size

/** The frames of a sprite, in order. Still sprites have one. */
export function framesOf(name: string): string[] {
  if (name in frames) return [name]
  const list: string[] = []
  while (`${name}_${list.length}` in frames) list.push(`${name}_${list.length}`)
  if (!list.length) throw new Error(`The atlas has no sprite called "${name}"`)
  return list
}

export function spriteOf(e: Entity): string {
  if (e.type === 'creature') return `c_${e.kind}`
  if (e.type === 'pickup') return `i_${e.kind}`
  return (e.kind === 'lever' || e.kind === 'generator') && e.on ? `f_${e.kind}_on` : `f_${e.kind}`
}

/** An atlas sprite as an HTML element, at a whole-number scale. Decorative: text next to it carries the meaning. */
export function icon(name: string, scale = 2, className = ''): HTMLElement {
  const { x, y, w, h } = frames[framesOf(name)[0]].frame
  const el = document.createElement('span')
  el.className = `icon ${className}`.trim()
  el.setAttribute('aria-hidden', 'true')
  Object.assign(el.style, {
    width: `${w * scale}px`, height: `${h * scale}px`,
    backgroundImage: `url(${ATLAS_IMAGE})`,
    backgroundPosition: `-${x * scale}px -${y * scale}px`,
    backgroundSize: `${sheetW * scale}px ${sheetH * scale}px`,
  })
  return el
}
