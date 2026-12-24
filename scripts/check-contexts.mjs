// Keeps the backend's contexts apart. Each folder of apps/server/contexts is one context with its
// own namespace, so the Blood compiler already refuses another context's short names. What it still
// allows is the full name, `blog_backend.users.UserOutput`; this refuses that outside an ACL
// adapter. `shared/` is open to every context and may use none of them.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const server = join(import.meta.dirname, '../apps/server')
const root = join(server, 'contexts')
const SHARED = 'shared'
const contexts = readdirSync(root, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
  .map((entry) => entry.name)
if (contexts.length === 0) throw new Error(`no contexts in ${root}`)

const problems = []
const folders = contexts.map((name) => ({ name, path: join(root, name), namespace: () => `blog_backend.${name}` }))
if (existsSync(join(server, SHARED))) {
  // shared/kernel declares blog_backend.shared.kernel
  const namespace = (file) => `blog_backend.${SHARED}.${file.split(sep)[0]}`
  folders.push({ name: SHARED, path: join(server, SHARED), namespace })
}

for (const { name, path: folder, namespace: expected } of folders) {
  for (const file of readdirSync(folder, { recursive: true })) {
    if (!file.endsWith('.blood')) continue
    const isAcl = file.startsWith(join('infrastructure', 'acl') + '/')
    const path = relative(process.cwd(), join(folder, file))
    const lines = readFileSync(join(folder, file), 'utf8').split('\n')

    const namespace = lines.find((line) => line.startsWith('namespace '))
    if (namespace !== `namespace ${expected(file)}`) {
      problems.push(`${path}: must declare \`namespace ${expected(file)}\``)
    }
    lines.forEach((line, index) => {
      const code = line.replace(/\/\/.*$/, '')
      for (const [, other] of code.matchAll(/\bblog_backend\.(\w+)/g)) {
        if (other === name || other === SHARED) continue
        if (isAcl && contexts.includes(other)) continue
        problems.push(`${path}:${index + 1}: ${name} uses ${other}; go through a port and an adapter in ${name}/infrastructure/acl`)
      }
    })
  }
}

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`ok: ${contexts.length} contexts keep to themselves (${contexts.join(', ')})`)
