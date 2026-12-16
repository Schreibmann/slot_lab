import { paletteEntries } from '../graph/node-registry'
import type { BuilderNodeType } from '../graph/graph-schema'

type Props = {
  onAdd: (type: BuilderNodeType) => void
}

export function NodePalette({ onAdd }: Props) {
  return (
    <aside className="flow-palette" aria-label="Палитра узлов">
      <p className="status-rail__brand">Узлы</p>
      {paletteEntries().map((entry) => (
        <button
          key={entry.type}
          type="button"
          className="flow-palette__item"
          onClick={() => onAdd(entry.type)}
        >
          <strong>{entry.label}</strong>
          <span>{entry.category} · {entry.type}</span>
        </button>
      ))}
    </aside>
  )
}
