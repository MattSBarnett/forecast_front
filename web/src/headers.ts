/** One item in a GRIB message, from a line such as "12  significanceOfReferenceTime = 1 [Start of forecast (...)]" */
export interface HeaderItem {
  /** Stays the same from message to message, so an item can be followed as the time changes */
  id: string
  section: number
  /** The bytes it takes up, counted from the start of its section */
  bytes: string
  /** The same bytes counted from the start of the message: the first one (from 0), and the one after the last */
  start: number
  end: number
  name: string
  value: string
  /** What the value stands for, when it's a code */
  meaning: string | null
  /** The code table the meaning came from, such as "grib2/tables/32/1.2.table" */
  table: string | null
}

export interface HeaderLine {
  text: string
  /** Null for headings and anything else that isn't an item */
  item: HeaderItem | null
}

export function parseHeader(text: string): HeaderLine[] {
  // Section 0 is the only one without a heading
  let section = 0
  let sectionStart = 0
  let sectionLength = 16
  return text.trimEnd().split('\n').map((line) => {
    const heading = line.match(/^=+ +SECTION_(\d+) \( length=(\d+)/)
    if (heading) {
      section = Number(heading[1])
      sectionStart += sectionLength
      sectionLength = Number(heading[2])
    }

    const parts = line.match(/^(\d+(?:-\d+)?) +(\S+) = (.*)$/)
    if (!parts) return { text: line, item: null }
    const [, bytes, name, content] = parts
    const [first, last = first] = bytes.split('-').map(Number)
    const code = content.match(/^(\S+) \[(.*)\((\S+\.table)\) \]$/)
    return {
      text: line,
      item: {
        id: `${section}/${bytes}/${name}`,
        section,
        bytes,
        start: sectionStart + first - 1,
        end: sectionStart + last,
        name,
        value: code ? code[1] : content,
        meaning: code ? code[2].trim() : null,
        table: code ? code[3] : null,
      },
    }
  })
}

const ECMWF = 'https://codes.ecmwf.int/grib/format/grib2'
const NCEP = 'https://www.nco.ncep.noaa.gov/pmb/docs/grib2/grib2_doc'

// Sections whose layout depends on a template: the item naming it, and the byte the template starts at
const TEMPLATES: Record<number, { name: string; from: number }> = {
  3: { name: 'gridDefinitionTemplateNumber', from: 15 },
  4: { name: 'productDefinitionTemplateNumber', from: 10 },
  5: { name: 'dataRepresentationTemplateNumber', from: 12 },
}

// Template numbers from here up are for each centre's own use, so aren't in the spec
const LOCAL_TEMPLATES = 32768

export interface SpecLink {
  label: string
  url: string
}

/** Where the published GRIB2 tables and layouts describe this item */
export function specLinks(item: HeaderItem, lines: HeaderLine[]): SpecLink[] {
  const links: SpecLink[] = []

  // Tables outside grib2/tables/<version> belong to a centre rather than the spec
  const table = item.table?.match(/^grib2\/tables\/(?:\d+\/)?(\d+)\.(\d+)((?:\.\d+)*)\.table$/)
  if (table) {
    const [, section, number, rest] = table
    const label = `Table ${section}.${number}${rest}`
    if (section === '4' && number === '1') {
      links.push({ label: 'Table 4.1', url: `${NCEP}/grib2_table4-1.shtml` })
    } else if (section === '4' && number === '2') {
      // ECMWF's site leaves out the tables of variables, but the US weather service has them
      links.push({ label, url: `${NCEP}/grib2_table4-2${rest.replaceAll('.', '-')}.shtml` })
    } else {
      const kind = isFlags(item) ? 'ftables' : 'ctables'
      links.push({ label, url: `${ECMWF}/${kind}/${section}/${number}/` })
    }
  }

  const template = TEMPLATES[item.section]
  const templateNumber = Number(lines.find((line) => line.item?.name === template?.name)?.item?.value ?? NaN)
  if (template && parseInt(item.bytes) >= template.from && templateNumber < LOCAL_TEMPLATES) {
    links.push({
      label: `Template ${item.section}.${templateNumber}`,
      url: `${ECMWF}/templates/${item.section}/${templateNumber}/`,
    })
  } else {
    links.push({ label: `Section ${item.section}`, url: `${ECMWF}/sections/${item.section}/` })
  }
  return links
}

/** Whether the value is a set of yes/no flags, which ecCodes writes out as bits */
export function isFlags(item: HeaderItem): boolean {
  return item.meaning !== null && /^([01]{8})+$/.test(item.meaning)
}

/** A code table: rows of code, abbreviation, meaning. In flag tables they're bit, value, meaning */
export interface CodeTable {
  title: string | null
  rows: [string, string, string][]
}

/** Whether a row of the item's table is the one (or, for flags, one of those) that applies */
export function rowApplies(item: HeaderItem, row: CodeTable['rows'][number]): boolean {
  // Bits are counted from 1, starting at the left
  if (isFlags(item)) return item.meaning![Number(row[0]) - 1] === row[1]
  return row[0] === item.value
}
