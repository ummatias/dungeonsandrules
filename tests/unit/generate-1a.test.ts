import { test } from 'vitest'
import { checkPages } from './generate-check'

test('floor 1 pages keep their promises (seeds 0 to 24)', () => checkPages(0, Array.from({ length: 25 }, (_, i) => 0 + i)))
