import type { BuilderNodeType } from '../graph/graph-schema'
import { paletteEntries } from '../graph/node-registry'

type Props = {
  presentTypes: readonly BuilderNodeType[]
  onAdd: (type: BuilderNodeType) => void
}

const CATEGORY_LABEL: Record<string, string> = {
  model: 'Модель',
  feature: 'Бонусы',
  output: 'Выход',
}

export function NodePalette({ presentTypes, onAdd }: Props) {
  const present = new Set(presentTypes)
  const groups = ['model', 'feature', 'output'] as const
  return (
    <aside className="flow-palette" aria-label="Палитра узлов">
      <h2>Узлы модели</h2>
      {groups.map((category) => (
        <div key={category} className="flow-palette__group">
          <p className="flow-palette__group-label">{CATEGORY_LABEL[category]}</p>
          {paletteEntries()
            .filter((entry) => entry.category === category)
            .map((entry) => {
              const taken = entry.unique && present.has(entry.type)
              return (
                <button
                  key={entry.type}
                  type="button"
                  className="flow-palette__item"
                  disabled={taken}
                  onClick={() => onAdd(entry.type)}
                >
                  <strong>{entry.label}</strong>
                  <span>{taken ? 'Уже на холсте' : CATEGORY_LABEL[entry.category]}</span>
                </button>
              )
            })}
        </div>
      ))}
    </aside>
  )
}
