import { test } from 'vitest'
import { checkPages } from './generate-check'

test('infinite mazes keep their promises (maze 1, seeds 0 to 2)', () => checkPages(3, Array.from({ length: 3 }, (_, i) => 0 + i)))
