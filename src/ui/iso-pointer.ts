import type { Point } from './iso'

/** A pointer that moves this far is dragging, not clicking. */
const DRAG = 8
/** Some mice scroll in lines instead of pixels. */
const LINE = 16

interface Handlers {
  /** The cell whose floor is at a point of the window, or -1. */
  readonly tileAt: (point: Point) => number
  /** Which kind of pointer is in use, before anything else is told. */
  readonly using: (pointer: string) => void
  readonly look: (tile: number) => void
  readonly press: (tile: number, pointer: string) => void
  readonly cycle: (tile: number) => void
  readonly drag: (by: Point) => void
}

/** Turns mouse, touch and wheel on the isometric page into looking, stepping, marking and dragging. */
export function listen(root: HTMLElement, on: Handlers): void {
  let down: { readonly id: number; readonly from: Point; last: Point; moved: boolean } | null = null
  let mouse = ''
  let touch = false
  const spot = (e: MouseEvent): Point => ({ x: e.clientX, y: e.clientY })
  const button = (e: Event): boolean => e.target instanceof Element && e.target.closest('button') !== null

  // The keyboard stays with the page when the board or its button is pressed.
  root.addEventListener('mousedown', (e) => e.preventDefault())
  root.addEventListener('pointerdown', (e) => {
    if (button(e)) return
    touch = e.pointerType !== 'mouse'
    on.using(e.pointerType)
    // A second finger does nothing while the first is down.
    if (down || e.button !== 0) return
    down = { id: e.pointerId, from: spot(e), last: spot(e), moved: false }
    root.setPointerCapture(e.pointerId)
  })
  root.addEventListener('pointermove', (e) => {
    if (down) {
      if (e.pointerId !== down.id) return
      const at = spot(e)
      if (Math.hypot(at.x - down.from.x, at.y - down.from.y) > DRAG) down.moved = true
      if (down.moved) {
        on.drag({ x: down.last.x - at.x, y: down.last.y - at.y })
        down.last = at
        return
      }
    }
    // The view also moves under a resting mouse. Only a mouse that really moved is pointing.
    const at = `${e.clientX},${e.clientY}`
    if (e.pointerType !== 'mouse' || at === mouse || button(e)) return
    mouse = at
    touch = false
    on.using('mouse')
    const tile = on.tileAt(spot(e))
    root.classList.toggle('aim', tile >= 0)
    on.look(tile)
  })
  root.addEventListener('pointerup', (e) => {
    if (e.pointerId !== down?.id) return
    const { moved } = down
    down = null
    const tile = on.tileAt(spot(e))
    if (!moved && tile >= 0) on.press(tile, e.pointerType)
  })
  // Also when the board is hidden in the middle of a press.
  for (const lost of ['pointercancel', 'lostpointercapture'] as const) root.addEventListener(lost, (e) => { if (e.pointerId === down?.id) down = null })
  root.addEventListener('pointerleave', () => on.look(-1))
  root.addEventListener('contextmenu', (e) => {
    e.preventDefault()
    // A long press is not a tap.
    down = null
    const tile = on.tileAt(spot(e))
    if (!touch && !button(e) && tile >= 0) on.cycle(tile)
  })
  root.addEventListener('wheel', (e) => {
    // Ctrl and the wheel belong to the browser's own zoom.
    if (e.ctrlKey) return
    e.preventDefault()
    const unit = e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : LINE
    // Some browsers turn Shift and the wheel sideways themselves.
    const turn = e.shiftKey && !e.deltaX
    on.drag({ x: (turn ? e.deltaY : e.deltaX) * unit, y: (turn ? 0 : e.deltaY) * unit })
  }, { passive: false })
}
