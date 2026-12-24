import atlasImage from '../assets/atlas.png'
import atlasData from '../assets/atlas.json'
import { content, type Kind } from '../grid/content'

interface Frame { readonly frame: { readonly x: number; readonly y: number; readonly w: number; readonly h: number } }

const ATLAS_IMAGE: string = atlasImage
const frames = atlasData.frames as Record<string, Frame>
const { w: sheetW, h: sheetH } = atlasData.meta.size

/** The frames of a sprite, in order. Still sprites have one. */
function framesOf(name: string): string[] {
  if (name in frames) return [name]
  const list: string[] = []
  while (`${name}_${list.length}` in frames) list.push(`${name}_${list.length}`)
  if (!list.length) throw new Error(`The atlas has no sprite called "${name}"`)
  return list
}

export function spriteOf(kind: Kind): string {
  const { holds } = content(kind)
  if ('creature' in holds) return `c_${holds.creature}`
  if ('item' in holds) return `i_${holds.item}`
  if ('fixture' in holds) return holds.fixture === 'generator' ? 'f_generator_on' : `f_${holds.fixture}`
  return `g_${kind}`
}

/** The isometric floor under a cell. Everything that is not a kind of ground stands on plain stone. */
export function tileOf(kind: Kind): string {
  return 'terrain' in content(kind).holds && kind !== 'wall' ? `t_${kind}` : 't_floor'
}
/** The size of a sprite in art pixels. */
export const sizeOf = (name: string): { readonly w: number; readonly h: number } => frames[framesOf(name)[0]].frame

/** True when the player has asked their system for less motion. */
export const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches

const px = (n: number): string => `calc(${n}px * var(--k))`

/** Runs through the frames of a sprite. */
export function animateFrames(el: HTMLElement, name: string, options: KeyframeAnimationOptions): Animation {
  const steps = framesOf(name).map((f) => ({ backgroundPosition: `${px(-frames[f].frame.x)} ${px(-frames[f].frame.y)}`, easing: 'steps(1, end)' }))
  return el.animate([...steps, steps.at(-1)!], options)
}

/** An atlas sprite as an HTML element. Lava, torches and generators keep moving. The CSS variable --k sets its whole-number scale. Decorative: the name beside it carries the meaning. */
export function icon(name: string): HTMLElement {
  const { x, y, w, h } = frames[framesOf(name)[0]].frame
  const el = document.createElement('span')
  el.className = 'icon'
  el.setAttribute('aria-hidden', 'true')
  Object.assign(el.style, {
    width: px(w), height: px(h), backgroundImage: `url(${ATLAS_IMAGE})`,
    backgroundPosition: `${px(-x)} ${px(-y)}`, backgroundSize: `${px(sheetW)} ${px(sheetH)}`,
  })
  if (framesOf(name).length > 1 && !name.startsWith('fx_') && !calm()) animateFrames(el, name, { duration: 1100, iterations: Infinity })
  return el
}
