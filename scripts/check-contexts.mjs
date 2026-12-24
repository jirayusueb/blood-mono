// Keeps the backend's contexts apart, and their dependencies pointing inward. Each folder of
// apps/server/contexts is one context with its own namespace, so the Blood compiler already refuses
// another context's short names. It still allows the full name, `blog_backend.users.UserOutput`, any
// layer's names inside one context, and another context's tables in a query; this refuses those three.
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const server = join(import.meta.dirname, '../apps/server')
const root = join(server, 'contexts')
const SHARED = 'shared'
const contexts = readdirSync(root, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
  .map((entry) => entry.name)
if (contexts.length === 0) throw new Error(`no contexts in ${root}`)

/** The file's lines without comments. A `//` in a string, as in an address, isn't one. */
function codeLines(text) {
  let inBlockString = false
  return text.split('\n').map((line) => {
    let inString = false
    for (let at = 0; at < line.length; at++) {
      if (line.startsWith('"""', at)) {
        inBlockString = !inBlockString
        at += 2
      } else if (inBlockString) continue
      else if (line[at] === '\\') at++
      else if (line[at] === '"') inString = !inString
      else if (!inString && line.startsWith('//', at)) return line.slice(0, at)
    }
    return line
  })
}

function filesOf(name, folder) {
  return readdirSync(folder, { recursive: true })
    .filter((file) => file.endsWith('.blood'))
    .map((file) => ({
      context: name,
      layer: file.split(sep)[0],
      isAcl: file.startsWith(join('infrastructure', 'acl') + sep),
      isTest: file.endsWith('_tests.blood'),
      path: relative(process.cwd(), join(folder, file)),
      namespace: name === SHARED ? `blog_backend.${SHARED}.${file.split(sep)[0]}` : `blog_backend.${name}`,
      lines: codeLines(readFileSync(join(folder, file), 'utf8')),
    }))
}

const files = [...contexts.flatMap((name) => filesOf(name, join(root, name))), ...filesOf(SHARED, join(server, SHARED))]

const ownerOfTable = new Map()
const declared = []
for (const { context, layer, isTest, lines } of files) {
  for (const line of lines) {
    for (const [, table] of line.matchAll(/CREATE (?:VIRTUAL )?TABLE (?:IF NOT EXISTS )?(\w+)/gi)) ownerOfTable.set(table, context)
    if (isTest || context === SHARED) continue
    const [, kind, name] = /^(?:pub |priv )?(fn|struct|enum|service|layer|bundle|const) ([\w.]+)/.exec(line) ?? []
    if (name === undefined) continue
    // A plain function counts only when it is called, since a local value or a method may share its name.
    const isPlainFunction = kind === 'fn' && !name.includes('.')
    const use = new RegExp(`(?<![\\w.])${name.replaceAll('.', '\\.')}${isPlainFunction ? '\\(' : '\\b'}`)
    declared.push({ context, layer, name, use })
  }
}

/** What each layer may not use. The presentation and the infrastructure don't know each other either. */
const OUTER_LAYERS = {
  domain: ['application', 'infrastructure', 'presentation'],
  application: ['infrastructure', 'presentation'],
  infrastructure: ['presentation'],
  presentation: ['infrastructure'],
}
const OUTER_PACKAGES = {
  domain: /\b(?:http|sql|md)\.|\bsql"/,
  application: /\b(?:http|sql|md)\.|\bsql"/,
  infrastructure: /\bhttp\./,
  presentation: /\bsql\.|\bsql"/,
}

function* problemsIn({ context, layer, isAcl, isTest }, line) {
  for (const [, other] of line.matchAll(/\bblog_backend\.(\w+)/g)) {
    if (other === context || other === SHARED) continue
    if (isAcl && contexts.includes(other)) continue
    yield `${context} uses ${other}; go through a port and an adapter in ${context}/infrastructure/acl`
  }
  for (const [, table] of line.matchAll(/\b(?:FROM|INTO|UPDATE|JOIN)\s+(\w+)/gi)) {
    const owner = ownerOfTable.get(table)
    if (owner !== undefined && owner !== context) yield `the table ${table} belongs to ${owner}`
  }
  // The file beside the layers wires them together, so it knows them all.
  if (context === SHARED || isTest || OUTER_LAYERS[layer] === undefined) return
  const tool = OUTER_PACKAGES[layer].exec(line)?.[0]
  if (tool !== undefined) yield `${layer} uses ${tool}, which belongs to another layer`
  for (const other of declared) {
    if (other.context === context && OUTER_LAYERS[layer].includes(other.layer) && other.use.test(line)) {
      yield `${layer} uses ${other.name}, which belongs to the ${other.layer} layer`
    }
  }
}

const problems = []
for (const file of files) {
  if (!file.lines.some((line) => line.trimEnd() === `namespace ${file.namespace}`)) {
    problems.push(`${file.path}: must declare \`namespace ${file.namespace}\``)
  }
  file.lines.forEach((line, index) => {
    for (const problem of problemsIn(file, line)) problems.push(`${file.path}:${index + 1}: ${problem}`)
  })
}

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`ok: ${contexts.length} contexts keep to themselves (${contexts.join(', ')}), and their layers point inward`)
