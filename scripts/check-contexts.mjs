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
      layer: name === SHARED ? file.split(sep)[1] : file.split(sep)[0],
      folder: file.split(sep).slice(0, 2).join('/'),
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
for (const { context, layer, folder, isTest, lines } of files) {
  for (const line of lines) {
    for (const [, table] of line.matchAll(/CREATE (?:VIRTUAL )?TABLE (?:IF NOT EXISTS )?(\w+)/gi)) ownerOfTable.set(table, context)
    if (isTest) continue
    const [, kind, name] = /^(?:pub |priv )?(fn|struct|enum|service|layer|bundle|const) ([\w.]+)/.exec(line) ?? []
    if (name === undefined) continue
    // A plain function counts only when it is called, since a local value or a method may share its name.
    const isPlainFunction = kind === 'fn' && !name.includes('.')
    const namespace = context === SHARED ? 'blog_backend\\.shared\\.kernel' : `blog_backend\\.${context}`
    const ending = `${name.replaceAll('.', '\\.')}${isPlainFunction ? '\\(' : '\\b'}`
    const useInFull = new RegExp(`\\b${namespace}\\.${ending}`)
    const use = new RegExp(`(?<![\\w.])${ending}|${useInFull.source}`)
    declared.push({ context, layer, folder, name, use, useInFull })
  }
}

/** `row.to_post()` names no type, so a method counts by its own name, unless an allowed layer has one alike. */
for (const it of declared) {
  const method = /^[A-Z]\w*\.([a-z]\w*)$/.exec(it.name)?.[1]
  if (method === undefined) continue
  it.method = method
  it.call = new RegExp(`\\.${method}\\(`)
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

/** Not even an adapter in `acl/` may touch these of another context. */
const HIDDEN_FROM_OTHERS = /^(?:infrastructure|domain\/(?:entities|value_objects))\b/

function* problemsIn({ context, layer, isAcl, isTest }, line) {
  for (const [, other] of line.matchAll(/\bblog_backend\.(\w+)/g)) {
    if (other === context || other === SHARED) continue
    if (isAcl && contexts.includes(other)) {
      const hidden = !isTest && declared.find(
        (it) => it.context === other && HIDDEN_FROM_OTHERS.test(it.folder) && it.useInFull.test(line),
      )
      if (hidden) yield `${context} uses ${other}'s ${hidden.name}, which is ${other}'s own business`
      continue
    }
    yield `${context} uses ${other}; go through a port and an adapter in ${context}/infrastructure/acl`
  }
  for (const [, table] of line.matchAll(/\b(?:FROM|INTO|UPDATE|JOIN)\s+(\w+)/gi)) {
    const owner = ownerOfTable.get(table)
    if (owner !== undefined && owner !== context) yield `the table ${table} belongs to ${owner}`
  }
  // The file beside the layers wires them together, so it knows them all.
  if (isTest || OUTER_LAYERS[layer] === undefined) return
  const tool = OUTER_PACKAGES[layer].exec(line)?.[0]
  if (tool !== undefined) yield `${layer} uses ${tool}, which belongs to another layer`
  for (const other of declared) {
    if (other.context !== context || !OUTER_LAYERS[layer].includes(other.layer)) continue
    const isCalled = other.call?.test(line) && !declared.some(
      (it) => it.context === context && it.method === other.method && !OUTER_LAYERS[layer].includes(it.layer),
    )
    if (isCalled || other.use.test(line)) {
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
