import { test } from 'vitest'
import { checkPages } from './generate-check'

test('floor 1 pages keep their promises (seeds 25 to 49)', () => checkPages(0, Array.from({ length: 25 }, (_, i) => 25 + i)))
