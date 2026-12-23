// What the graph (a surface module) and the pane's summary rows (the hooks module) both draw with.

import type { AgentNode, AgentState } from '../types'

export const MAIN = 'main'

export const COLORS: Record<AgentState, string> = { thinking: '#ff9e3d', acting: '#5aa9ff', waiting: '#82c796' }
export const GLYPH: Record<AgentState, string> = { thinking: '▓', acting: '█', waiting: '░' }
export const FAILED = '#ff5f5f'

export const clip = (text: string, max: number) => (text.length > max ? text.slice(0, Math.max(0, max - 1)) + '…' : text)

export const count = (n: number) => (n < 1000 ? `${n}` : n < 1e6 ? `${(n / 1000).toFixed(1)}k` : `${(n / 1e6).toFixed(2)}M`)

export const span = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s}s`
  if (s < 3600) return s % 60 === 0 ? `${s / 60}m` : `${Math.floor(s / 60)}m${s % 60}s`
  return `${Math.floor(s / 3600)}h${Math.floor((s % 3600) / 60)}m`
}

export const duration = (a: AgentNode) =>
  a.startedAt === undefined || a.endedAt === undefined ? '' : span(a.endedAt - a.startedAt)

// The state an agent is in right now, if it is in one.
export const stateOf = (a: AgentNode): AgentState | undefined => {
  const last = a.segments?.[a.segments.length - 1]
  return last && last.to === undefined ? last.state : undefined
}

// What a running agent is doing: its tool, or its state.
export const activityOf = (a: AgentNode) => {
  const s = stateOf(a)
  if (s === 'acting') return a.tool ?? 'acting'
  if (s === 'thinking') return 'thinking'
  return a.status === 'idle' ? 'idle' : 'waiting'
}

export const accentOf = (a: AgentNode) => {
  const s = stateOf(a)
  return a.status === 'failed' ? FAILED : s ? COLORS[s] : undefined
}

// Agents in the order the timeline draws them: each parent, then its children.
export function inTreeOrder(agents: AgentNode[], id = MAIN): AgentNode[] {
  return [...agents.filter(a => a.id === id), ...agents.filter(a => a.parentId === id).flatMap(a => inTreeOrder(agents, a.id))]
}

// The run's time: from its first activity to its last event.
export function runSpan(agents: AgentNode[], runEnd: number) {
  const stamps = agents.flatMap(a => (a.segments ?? []).flatMap(s => [s.from, s.to ?? runEnd]))
  const t0 = stamps.length > 0 ? Math.min(...stamps) : runEnd
  const t1 = stamps.length > 0 ? Math.max(...stamps) : runEnd
  return { t0, total: Math.max(1000, t1 - t0) }
}
