import { xOf, yOf } from '../engine/grid'
import type { Page } from '../grid/page'
import { spriteOf } from '../render/frames'
import type { Point } from './iso'

/** What a cell shows, for a scene to take over: the element to hide and the sprite to play instead. */
export interface Figure {
  readonly el: HTMLElement
  readonly sprite: string
  readonly at: Point
  /** Drawn around its middle, like flat ground, and not standing on its feet. */
  readonly lies: boolean
}

/** Where scenes happen. Each view of the page has its own. All points are in CSS pixels on the layer. */
export interface Place {
  readonly layer: HTMLElement
  /** What a blow shakes: everything but the layer's surroundings. */
  readonly shaken: HTMLElement
  /** About the reach of one cell across, and the height scenes have above one. */
  readonly size: Point
  /** How round a circle on the floor looks. */
  readonly squash: number
  /** Where something on a cell is drawn: around this point in the flat view, standing on it in the isometric one. */
  spot(tile: number): Point
  /** The middle of what is on a cell, where blows land and lines end. */
  heart(tile: number): Point
  /** The floor of a cell. */
  floor(tile: number): Point
  /** The way to a cell some columns and rows away. */
  step(dx: number, dy: number): Point
  /** Drawing order at a point, or null when the last one added is on top. */
  order(at: Point): number | null
  figure(tile: number): Figure
  /** The cell itself, for shaking. */
  ground(tile: number): HTMLElement
  /** The sprite of darkness covering a cell. */
  readonly shade: string
  /** Whether standing things cast one. */
  readonly shadows: boolean
  /** The explorer's sprites, waiting and fallen. */
  readonly hero: { readonly waiting: string; readonly fallen: string }
  /** The explorer's sprite on the way from one cell to another. */
  facing(from: number, to: number): string
}

/** The flat grid, measured from its cells. */
export function flatPlace(page: Page, cells: readonly HTMLElement[], layer: HTMLElement, shaken: HTMLElement): Place {
  const art = (tile: number): HTMLElement => cells[tile].querySelector<HTMLElement>('.art')!
  const spot = (tile: number): Point => {
    const cell = cells[tile]
    const { offsetTop, offsetHeight } = art(tile)
    return { x: cell.offsetLeft + cell.offsetWidth / 2, y: cell.offsetTop + offsetTop + offsetHeight / 2 }
  }
  return {
    layer, shaken, squash: 1, shade: 'g_shadow', shadows: false, hero: { waiting: 'hero_front', fallen: 'hero_fallen' },
    get size() { return { x: cells[0].offsetWidth, y: cells[0].offsetHeight } },
    spot, heart: spot, floor: spot,
    step: (dx, dy) => ({ x: dx * cells[0].offsetWidth, y: dy * cells[0].offsetHeight }),
    order: () => null,
    figure: (tile) => ({ el: art(tile), sprite: spriteOf(page.cells[tile]), at: spot(tile), lies: false }),
    ground: (tile) => cells[tile],
    facing: () => 'hero_front',
  }
}

/** Which way one cell lies from another, -1 to 1 along columns and rows. */
export const way = (page: Page, from: number, to: number): Point =>
  ({ x: Math.sign(xOf(page, to) - xOf(page, from)), y: Math.sign(yOf(page, to) - yOf(page, from)) })
