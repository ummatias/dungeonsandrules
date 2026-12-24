import { xOf, yOf } from '../engine/grid'
import { content, type Kind } from '../grid/content'
import type { Page } from '../grid/page'
import { icon, spriteOf } from '../render/frames'
import { h } from './dom'

const NS = 'http://www.w3.org/2000/svg'

export const art = (kind: Kind): HTMLElement => h('span', { class: 'art' }, icon(spriteOf(kind)))

/** What a cell shows. Nothing here may depend on whether the cell is dangerous. */
export const face = (kind: Kind): HTMLElement[] => {
  const { name } = content(kind)
  return [art(kind), h('span', { class: name.length > 8 ? 'name long' : 'name' }, name)]
}

/** The pencil line over the page. */
export function pencil(page: Page): { el: SVGSVGElement; draw(earlier: readonly number[], walked: readonly number[]): void } {
  const el = document.createElementNS(NS, 'svg')
  el.setAttribute('viewBox', `0 0 ${page.w} ${page.h}`)
  el.setAttribute('preserveAspectRatio', 'none')
  el.setAttribute('aria-hidden', 'true')
  const lines = ['earlier', 'walked'].map((name) => {
    const line = document.createElementNS(NS, 'polyline')
    line.setAttribute('class', name)
    el.append(line)
    return line
  })
  const points = (tiles: readonly number[]): string => tiles.map((i) => `${xOf(page, i) + 0.5},${yOf(page, i) + 0.5}`).join(' ')
  return {
    el,
    draw: (earlier, walked) => {
      lines[0].setAttribute('points', points(earlier))
      lines[1].setAttribute('points', points(walked))
    },
  }
}
