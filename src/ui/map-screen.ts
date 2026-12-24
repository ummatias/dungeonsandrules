import { ITEMS } from '../engine/catalog'
import { TREASURE } from '../engine/step'
import type { ItemKind } from '../engine/types'
import type { FloorRoom } from '../gen/floor'
import type { Archetype } from '../gen/room'
import { icon } from '../render/frames'
import { choices, FLOOR_NAMES, floorOf, haul, type RunState } from '../run/run'
import { fill, h } from './dom'

export const ROOM_TYPES: Readonly<Record<Archetype, { name: string; text: string }>> = {
  traversal: { name: 'Passage', text: 'Find the safe way through.' },
  interaction: { name: 'Mechanism', text: 'Something here must be switched before you can pass.' },
  puzzle: { name: 'Puzzle', text: 'The way is shut. A tool in the room opens it, if you use it well.' },
  treasure: { name: 'Hoard', text: 'Extra treasure, lying where it is hardest to take.' },
  challenge: { name: 'Trial', text: 'Two problems, one after the other.' },
  rest: { name: 'Camp', text: 'Nothing here will hurt you. Pick a tool for the road.' },
  elite: { name: 'Gauntlet', text: 'Hard problems that get in each other\'s way, for a better reward.' },
  boss: { name: 'Guardian', text: 'The last room of the floor.' },
}
const RISKS = { 1: 'Low risk', 2: 'Medium risk', 3: 'High risk' } as const
const REWARDS: Readonly<Record<FloorRoom['reward'], { name: string; sprite: string }>> = {
  gold: { name: 'Gold', sprite: 'i_gold' }, gem: { name: 'A Gem', sprite: 'i_gem' }, tool: { name: 'A tool, one of two', sprite: 'i_molotov' },
  equipment: { name: 'A rare find, your choice', sprite: 'i_shield' }, choice: { name: 'A tool, one of three', sprite: 'm_treasure' },
  descent: { name: 'The way down, and a rare find', sprite: 't_exit' },
}

function satchel(run: RunState): HTMLElement | null {
  const tools = (Object.keys(run.inventory) as ItemKind[]).filter((k) => run.inventory[k] && !TREASURE.has(k))
  if (!tools.length) return null
  return h('section', { class: 'key' }, h('h3', {}, 'In your satchel'),
    h('ul', {}, ...tools.map((k) => h('li', {}, icon(`i_${k}`, 1), h('span', {}, h('strong', {}, ITEMS[k]!.name), run.inventory[k]! > 1 ? ` ×${run.inventory[k]}` : '')))))
}

function roomKey(): HTMLElement {
  return h('section', { class: 'key' }, h('h3', {}, 'Rooms'),
    h('ul', {}, ...(Object.keys(ROOM_TYPES) as Archetype[]).map((t) => h('li', {}, icon(`m_${t}`, 1), h('span', {}, h('strong', {}, ROOM_TYPES[t].name))))))
}

/** The whole floor at once: every room, connection, risk and reward. */
export class MapScreen {
  readonly root: HTMLElement
  private readonly chart = h('div', { class: 'chart' })
  private readonly detail = h('section', { class: 'detail', 'aria-live': 'polite', 'aria-label': 'Selected room' })
  private selected: number
  private readonly narrow = matchMedia('(max-width: 760px), (max-width: 1000px) and (orientation: portrait)')
  private readonly onFlip = (): void => this.draw()

  constructor(private readonly run: RunState, private readonly onEnter: (id: number) => void, onLeave: () => void) {
    this.selected = choices(run)[0]
    const floor = floorOf(run)
    this.root = h('main', { class: 'map' },
      h('header', { class: 'bar' },
        h('div', {}, h('p', { class: 'place' }, `Floor ${run.floor + 1}`), h('h1', {}, FLOOR_NAMES[run.floor])),
        h('span', { class: 'haul', role: 'img', 'aria-label': `Haul: ${haul(run.inventory)}` }, icon('i_gold', 1), String(haul(run.inventory))),
        h('div', { class: 'tools' }, h('button', { class: 'quiet', onclick: onLeave }, 'Menu'))),
      h('div', { class: 'scroll', role: 'group', 'aria-label': `Floor map with ${floor.rooms.length} rooms` }, this.chart),
      h('aside', { class: 'side' }, this.detail, satchel(run), roomKey()))
    this.narrow.addEventListener('change', this.onFlip)
    this.draw()
    requestAnimationFrame(() => this.chart.querySelector('.open')?.scrollIntoView({ block: 'center', inline: 'center' }))
  }

  destroy(): void {
    this.narrow.removeEventListener('change', this.onFlip)
  }

  /** Percent positions: left to right on wide screens, top to bottom on phones. */
  private place(r: FloorRoom): { x: number; y: number } {
    const floor = floorOf(this.run)
    const width = floor.rooms.filter((o) => o.layer === r.layer).length
    const along = ((r.layer + 0.5) / floor.layers) * 100
    // A slight, fixed stagger keeps the chart from looking like a table.
    const across = ((r.lane + 0.5) / width) * 84 + 8 + (((r.id * 37) % 7) - 3) * 0.9
    return this.narrow.matches ? { x: across, y: along } : { x: along, y: across }
  }

  private draw(): void {
    const { rooms } = floorOf(this.run)
    const open = choices(this.run)
    const done = new Set(this.run.cleared)
    const ahead = new Set<number>(open)
    for (const r of rooms) if (ahead.has(r.id)) r.next.forEach((n) => ahead.add(n))
    const here = this.run.cleared.at(-1)

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', '0 0 100 100')
    svg.setAttribute('preserveAspectRatio', 'none')
    svg.setAttribute('aria-hidden', 'true')
    for (const r of rooms) {
      for (const n of r.next) {
        const a = this.place(r)
        const b = this.place(rooms[n])
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line')
        for (const [k, v] of Object.entries({ x1: a.x, y1: a.y, x2: b.x, y2: b.y })) line.setAttribute(k, String(v))
        const walked = done.has(r.id) && done.has(n)
        line.setAttribute('class', walked ? 'walked' : r.id === here && open.includes(n) ? 'next' : ahead.has(r.id) ? '' : 'closed')
        svg.append(line)
      }
    }
    fill(this.chart, svg as unknown as HTMLElement, ...rooms.map((r) => {
      const { x, y } = this.place(r)
      const state = done.has(r.id) ? 'done' : open.includes(r.id) ? 'open' : ahead.has(r.id) ? 'ahead' : 'closed'
      const status = { done: 'cleared', open: 'can be entered now', ahead: 'further on', closed: 'out of reach' }[state]
      return h('button', {
        class: `node ${state} ${r.type}`, style: `left:${x}%;top:${y}%`, 'data-room': r.id,
        'aria-pressed': r.id === this.selected ? 'true' : 'false',
        'aria-label': `${ROOM_TYPES[r.type].name}, ${RISKS[r.risk].toLowerCase()}, ${status}${r.id === here ? ', you are here' : ''}`,
        onclick: () => { this.selected = r.id; this.draw(); this.chart.querySelector<HTMLElement>(`[data-room="${r.id}"]`)?.focus() },
        ondblclick: () => { if (open.includes(r.id)) this.onEnter(r.id) },
      }, r.id === here ? icon('hero_front', 2, 'me') : icon(`m_${r.type}`, 2),
      h('span', { class: 'pips', 'aria-hidden': 'true' }, ...Array.from({ length: r.risk }, () => h('i')))) 
    }))
    this.drawDetail(rooms[this.selected], open.includes(this.selected))
  }

  private drawDetail(r: FloorRoom, canEnter: boolean): void {
    const type = ROOM_TYPES[r.type]
    const reward = REWARDS[r.reward]
    fill(this.detail,
      h('div', { class: 'subject' }, icon(`m_${r.type}`, 3), h('div', {}, h('h2', {}, type.name), h('p', {}, type.text))),
      h('dl', { class: 'facts' },
        h('dt', {}, 'Risk'), h('dd', {}, RISKS[r.risk]),
        h('dt', {}, 'Reward'), h('dd', {}, icon(reward.sprite, 1), reward.name)),
      canEnter
        ? h('button', { class: 'primary enter', onclick: () => this.onEnter(r.id) }, 'Enter room')
        : h('p', { class: 'note' }, this.run.cleared.includes(r.id) ? 'Cleared. There is no way back.' : 'Not connected to where you stand now.'))
  }
}
