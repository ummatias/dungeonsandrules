import { expect, test } from 'vitest'
import { footprint } from '../../src/engine/evaluate'
import { xOf, yOf } from '../../src/engine/grid'
import { Draft } from '../../src/gen/draft'
import { picture } from './helpers'

test('a Titan keeps its four tiles and its band when the room is flipped or turned', () => {
  for (const flip of [false, true]) {
    for (const transpose of [false, true]) {
      const d = new Draft(7, 5)
      d.player = d.i(0, 0)
      d.creature('titan', 1, 2, { dir: 'E' })
      const w = d.toWorld(flip, transpose)
      const { core } = w
      const body = footprint(core, core.entities[0])
      expect(body).toHaveLength(4)
      // Undo the flip and turn: the body must be back on x 1-2, y 2-3.
      const back = body.map((i) => {
        const [a, b] = [xOf(core, i), yOf(core, i)]
        const [x, y] = transpose ? [b, a] : [a, b]
        return `${x},${flip ? 4 - y : y}`
      }).sort()
      expect(back).toEqual(['1,2', '1,3', '2,2', '2,3'])
      expect(picture(w).match(/X/g)).toHaveLength(4 + 15)
    }
  }
})
