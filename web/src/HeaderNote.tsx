import { useEffect, useRef } from 'react'
import { explain } from './explanations.ts'
import { isFlags, rowApplies, specLinks, type CodeTable, type HeaderItem, type HeaderLine } from './headers.ts'

interface Props {
  item: HeaderItem
  lines: HeaderLine[]
  tables: Record<string, CodeTable>
  onClose: () => void
}

/** What one item in the headers means, with the other values it could have had */
function HeaderNote({ item, lines, tables, onClose }: Props) {
  const table = item.table ? tables[item.table] : undefined
  const flags = isFlags(item)
  const current = useRef<HTMLTableRowElement>(null)

  // Some tables have hundreds of rows, so go to the one that applies
  useEffect(() => {
    const row = current.current
    const box = row?.closest('.code-table')
    if (row && box) box.scrollTop = row.offsetTop - (box.clientHeight - row.offsetHeight) / 2
  }, [item.id, item.value, table])

  const first = table?.rows.findIndex((row) => rowApplies(item, row))
  return (
    <section className="header-note" aria-label={`About ${item.name}`}>
      <div className="header-note-top">
        <strong>{item.name}</strong>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
      <p>
        Section {item.section}, {item.bytes.includes('-') ? 'bytes' : 'byte'} {item.bytes}
        {item.section > 0 && ` (${item.start + 1}${item.end > item.start + 1 ? `-${item.end}` : ''} in the message)`}
      </p>
      <p>{explain(item.name) ?? 'There is no explanation for this one yet, but the spec below describes it.'}</p>
      {item.meaning && (
        <p>
          <strong>{item.value}</strong> means{' '}
          {flags ? `the bits ${item.meaning}, each a separate setting` : item.meaning}
        </p>
      )}
      {item.value === 'MISSING' && (
        <p>
          <strong>MISSING</strong> means the file gives no value here
        </p>
      )}
      {table && (
        <div className="code-table">
          <table>
            <thead>
              <tr>
                <th>{flags ? 'Bit' : 'Code'}</th>
                {flags && <th>Value</th>}
                <th>Meaning</th>
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, i) => (
                <tr key={i} ref={i === first ? current : null} className={rowApplies(item, row) ? 'chosen' : undefined}>
                  <td>{row[0]}</td>
                  {flags && <td>{row[1]}</td>}
                  <td>{row[2]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p>
        GRIB2 spec:{' '}
        {specLinks(item, lines).map(({ label, url }, i) => (
          <span key={url}>
            {i > 0 && ', '}
            <a href={url} target="_blank" rel="noreferrer">
              {label}
            </a>
          </span>
        ))}
      </p>
    </section>
  )
}

export default HeaderNote
