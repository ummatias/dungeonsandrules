import { test } from 'vitest'
import { checkPages } from './generate-check'

test('floor 3 pages keep their promises (seeds 0 to 2)', () => checkPages(2, Array.from({ length: 3 }, (_, i) => 0 + i)))
