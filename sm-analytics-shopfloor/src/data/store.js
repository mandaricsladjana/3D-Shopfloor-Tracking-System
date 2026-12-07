import { generateData } from './generateData.js'
import { buildIndex } from './metrics.js'

// Generated once per session (deterministic seed → identical numbers on every load).
const raw = generateData()
export const DATA = { ...raw, index: buildIndex(raw) }
