import { test } from 'vitest'
import { checkPages } from './generate-check'

test('infinite mazes keep their promises (maze 7, seeds 6 to 7)', () => checkPages(9, Array.from({ length: 2 }, (_, i) => 6 + i)))
