import { test } from 'vitest'
import { checkPages } from './generate-check'

test('infinite mazes keep their promises (maze 3, seeds 3 to 5)', () => checkPages(5, Array.from({ length: 3 }, (_, i) => 3 + i)))
