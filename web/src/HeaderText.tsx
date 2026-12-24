import { useEffect, useRef } from 'react'
import type { HeaderLine } from './headers.ts'

interface Props {
  lines: HeaderLine[]
  /** The id of the chosen item */
  chosen: string | null
  onChoose: (id: string) => void
}

/** The headers as text, where clicking a line chooses its item */
function HeaderText({ lines, chosen, onChoose }: Props) {
  const chosenLine = useRef<HTMLSpanElement>(null)

  // Showing the explanation makes this box shorter, which can hide the line that was clicked
  useEffect(() => {
    chosenLine.current?.scrollIntoView({ block: 'nearest', inline: 'start' })
  }, [chosen])

  // Spans rather than buttons, so the text can still be selected and copied
  return (
    <pre>
      {lines.map(({ text, item }, i) =>
        item ? (
          <span
            key={i}
            ref={item.id === chosen ? chosenLine : null}
            className={item.id === chosen ? 'header-item chosen' : 'header-item'}
            role="button"
            tabIndex={0}
            aria-pressed={item.id === chosen}
            onClick={() => window.getSelection()?.isCollapsed !== false && onChoose(item.id)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              onChoose(item.id)
            }}
          >
            {text + '\n'}
          </span>
        ) : (
          text + '\n'
        ),
      )}
    </pre>
  )
}

export default HeaderText
