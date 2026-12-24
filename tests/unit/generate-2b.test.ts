import { test } from 'vitest'
import { checkPages } from './generate-check'

test('floor 2 pages keep their promises (seeds 8 to 15)', () => checkPages(1, Array.from({ length: 8 }, (_, i) => 8 + i)))
