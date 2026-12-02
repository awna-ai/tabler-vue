// Bootstrap's collapse states: a panel at rest is `.collapse` (hidden) or `.collapse.show`, and only `.collapsing`
// while its height moves.
export type CollapsePhase = 'shown' | 'hidden' | 'showing' | 'hiding'

export const collapsePhases = {
  shown: 'collapse show',
  hidden: 'collapse',
  showing: 'collapsing',
  hiding: 'collapsing',
} as const satisfies Record<CollapsePhase, string>
