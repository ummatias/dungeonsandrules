import { test } from 'vitest'
import { checkPages } from './generate-check'

test('floor 3 pages keep their promises (seeds 6 to 8)', () => checkPages(2, Array.from({ length: 3 }, (_, i) => 6 + i)))
