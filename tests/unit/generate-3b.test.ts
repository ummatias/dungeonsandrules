import { test } from 'vitest'
import { checkPages } from './generate-check'

test('floor 3 pages keep their promises (seeds 3 to 5)', () => checkPages(2, Array.from({ length: 3 }, (_, i) => 3 + i)))
