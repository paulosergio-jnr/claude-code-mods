// The summary rows' layout: one per agent, name, meter, tool or state, tokens.

import type { AgentNode, AgentState } from '../types'
import { COLORS, FAILED, GLYPH, accentOf, activityOf, clip, count, duration, inTreeOrder, runSpan, stateOf } from './shared'

type Run = { text: string; color?: string; dim?: boolean }

export type SummaryRow = {
  id: string
  badge: Run
  name: string
  meter: Run[]
  detail: string
  accent?: string
  isWorking: boolean
  tokens: string
}

const STATES: readonly AgentState[] = ['thinking', 'acting', 'waiting']
const METER = 12
const METER_MIN = 6
const IN_WIDTH = 10 // room for the input count, so the output count sits well apart from it
const TOKENS_WIDTH = IN_WIDTH + 8

const detailOf = (a: AgentNode) =>
  a.status === 'done' ? `done ${duration(a)}` : a.status === 'failed' ? `failed ${duration(a)}` : activityOf(a)

const badgeOf = (a: AgentNode): Run => {
  if (a.status === 'done') return { text: '✓', color: COLORS.waiting }
  if (a.status === 'failed') return { text: '✗', color: FAILED }
  const s = stateOf(a)
  return s ? { text: '●', color: COLORS[s] } : { text: '○', dim: true }
}

// How long the agent has run against the whole run, as a bar: the filled part is
// coloured by how its time split between thinking, acting and waiting, the rest dotted.
function meterOf(a: AgentNode, cells: number, total: number, runEnd: number): Run[] {
  const spent: Record<AgentState, number> = { thinking: 0, acting: 0, waiting: 0 }
  for (const s of a.segments ?? []) spent[s.state] += Math.max(0, (s.to ?? runEnd) - s.from)
  const sum = spent.thinking + spent.acting + spent.waiting
  const filled = sum === 0 ? 0 : Math.max(1, Math.min(cells, Math.round((sum / total) * cells)))

  // Each state ends where its share of the filled part does, so the parts always add up to it.
  const runs: Run[] = []
  let until = 0
  let drawn = 0
  for (const state of STATES) {
    until += spent[state]
    const end = Math.round((until / (sum || 1)) * filled)
    if (end > drawn) runs.push({ text: GLYPH[state].repeat(end - drawn), color: COLORS[state] })
    drawn = end
  }
  if (drawn < cells) runs.push({ text: '░'.repeat(cells - drawn), color: 'gray', dim: true })
  return runs
}

// Lays the rows out in `width` cells; where they do not fit, the tokens go first, then the meter.
export function summaryRows(agents: AgentNode[], runEnd: number, width: number): SummaryRow[] {
  const list = inTreeOrder(agents)
  const { total } = runSpan(list, runEnd)
  const nameW = Math.min(Math.max(8, ...list.map(a => a.label.length + 2)), 18)
  const detailW = Math.min(Math.max(10, ...list.map(a => detailOf(a).length + 2)), 16)
  const base = 2 + nameW + 3 + detailW
  const hasTokens = base + METER_MIN + TOKENS_WIDTH <= width
  const room = width - base - (hasTokens ? TOKENS_WIDTH : 0)
  const meterW = room < METER_MIN ? 0 : Math.min(METER, room)

  return list.map(a => ({
    id: a.id,
    badge: badgeOf(a),
    name: clip(a.label, nameW - 1).padEnd(nameW),
    meter: meterW > 0 ? meterOf(a, meterW, total, runEnd) : [],
    detail: clip(detailOf(a), detailW - 1).padEnd(detailW),
    accent: accentOf(a),
    isWorking: a.status === 'working' && stateOf(a) !== 'waiting',
    tokens: hasTokens ? `↑${count(a.tokensIn ?? 0)}`.padEnd(IN_WIDTH) + `↓${count(a.tokensOut ?? 0)}` : '',
  }))
}
