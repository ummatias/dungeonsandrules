import type { Page } from '../grid/page'
import { floorPoint, limit, type Point } from './iso'

/** How far the explorer stands from the middle, as a part of the window. Rows run to the lower left, so that is where the page ahead is. */
const AHEAD = 0.08

/** What part of the isometric page is in view. It follows a cell until the player looks around. */
export class Camera {
  /** CSS pixels per art pixel, and the size of the window in CSS pixels. */
  k = 2
  size: Point = { x: 0, y: 0 }
  /** The art pixel in the middle of the window. */
  at: Point = { x: 0, y: 0 }
  /** The player is looking around. */
  free = false
  private target = 0
  private pan: Point = { x: 0, y: 0 }

  constructor(private readonly page: Page, private readonly root: HTMLElement, private readonly world: HTMLElement, private readonly moved: () => void) {}

  /** Reads the scale from the page. Asking for it anywhere else would make the browser lay the page out again. */
  measure(): void {
    this.k = Number(getComputedStyle(this.root).getPropertyValue('--k')) || 2
    this.size = { x: this.root.clientWidth, y: this.root.clientHeight }
  }
  /** Goes to a cell, and stops looking around. */
  follow(tile: number, instant: boolean): void {
    this.target = tile
    this.pan = { x: 0, y: 0 }
    this.free = false
    this.move(instant)
  }
  /** Looks around by this many CSS pixels. */
  look(by: Point): void {
    this.pan = { x: this.pan.x + by.x / this.k, y: this.pan.y + by.y / this.k }
    this.free = true
    this.move(true)
  }
  move(instant = false): void {
    const { k, size } = this
    if (!size.x || !size.y) return
    const view = { x: size.x / k, y: size.y / k }
    const { x, y } = floorPoint(this.page, this.target)
    const goal = { x: x - view.x * AHEAD, y: y + view.y * AHEAD }
    this.at = limit(this.page, view, { x: goal.x + this.pan.x, y: goal.y + this.pan.y })
    // Dragging against the edge must not have to be undone first.
    if (this.free) this.pan = { x: this.at.x - goal.x, y: this.at.y - goal.y }
    this.root.classList.toggle('instant', instant)
    this.world.style.transform = `translate(${Math.round(size.x / 2 - this.at.x * k)}px, ${Math.round(size.y / 2 - this.at.y * k)}px)`
    this.moved()
  }
}
