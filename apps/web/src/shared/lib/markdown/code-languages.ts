import type { LanguageInput } from 'shiki/core'

/** Its colours are the `--shiki-*` variables in `global.css`, so they follow the reader's theme. */
export const codeTheme = 'css-variables'

export interface CodeLanguage {
  /** What is written after the ``` of a code block. */
  readonly id: string
  readonly label: string
  readonly aliases?: ReadonlyArray<string>
  readonly load: LanguageInput
}

/** Each grammar is a file of its own, fetched when a post first uses it. */
export const codeLanguages: ReadonlyArray<CodeLanguage> = [
  {
    id: 'bash',
    label: 'Bash',
    aliases: ['sh', 'shell', 'zsh', 'shellscript'],
    load: () => import('shiki/langs/bash.mjs'),
  },
  {
    id: 'blood',
    label: 'Blood',
    // The grammar is a copy of `editors/textmate` in anomalyco/blood (MIT License, Copyright (c) 2026 Anomaly).
    load: () =>
      import('./blood.tmLanguage.json').then(({ default: grammar }) => ({ ...grammar, name: 'blood' }) as never),
  },
  { id: 'c', label: 'C', load: () => import('shiki/langs/c.mjs') },
  { id: 'cpp', label: 'C++', aliases: ['c++'], load: () => import('shiki/langs/cpp.mjs') },
  { id: 'csharp', label: 'C#', aliases: ['cs', 'c#'], load: () => import('shiki/langs/csharp.mjs') },
  { id: 'css', label: 'CSS', load: () => import('shiki/langs/css.mjs') },
  { id: 'diff', label: 'Diff', aliases: ['patch'], load: () => import('shiki/langs/diff.mjs') },
  { id: 'docker', label: 'Dockerfile', aliases: ['dockerfile'], load: () => import('shiki/langs/docker.mjs') },
  { id: 'go', label: 'Go', aliases: ['golang'], load: () => import('shiki/langs/go.mjs') },
  { id: 'graphql', label: 'GraphQL', aliases: ['gql'], load: () => import('shiki/langs/graphql.mjs') },
  { id: 'html', label: 'HTML', load: () => import('shiki/langs/html.mjs') },
  { id: 'java', label: 'Java', load: () => import('shiki/langs/java.mjs') },
  {
    id: 'javascript',
    label: 'JavaScript',
    aliases: ['js', 'mjs', 'cjs'],
    load: () => import('shiki/langs/javascript.mjs'),
  },
  { id: 'json', label: 'JSON', aliases: ['jsonc'], load: () => import('shiki/langs/json.mjs') },
  { id: 'jsx', label: 'JSX', load: () => import('shiki/langs/jsx.mjs') },
  { id: 'kotlin', label: 'Kotlin', aliases: ['kt'], load: () => import('shiki/langs/kotlin.mjs') },
  { id: 'lua', label: 'Lua', load: () => import('shiki/langs/lua.mjs') },
  { id: 'markdown', label: 'Markdown', aliases: ['md'], load: () => import('shiki/langs/markdown.mjs') },
  { id: 'nginx', label: 'Nginx', load: () => import('shiki/langs/nginx.mjs') },
  { id: 'php', label: 'PHP', load: () => import('shiki/langs/php.mjs') },
  { id: 'python', label: 'Python', aliases: ['py'], load: () => import('shiki/langs/python.mjs') },
  { id: 'ruby', label: 'Ruby', aliases: ['rb'], load: () => import('shiki/langs/ruby.mjs') },
  { id: 'rust', label: 'Rust', aliases: ['rs'], load: () => import('shiki/langs/rust.mjs') },
  { id: 'sql', label: 'SQL', load: () => import('shiki/langs/sql.mjs') },
  { id: 'swift', label: 'Swift', load: () => import('shiki/langs/swift.mjs') },
  { id: 'toml', label: 'TOML', load: () => import('shiki/langs/toml.mjs') },
  { id: 'tsx', label: 'TSX', load: () => import('shiki/langs/tsx.mjs') },
  {
    id: 'typescript',
    label: 'TypeScript',
    aliases: ['ts', 'mts', 'cts'],
    load: () => import('shiki/langs/typescript.mjs'),
  },
  { id: 'xml', label: 'XML', aliases: ['svg'], load: () => import('shiki/langs/xml.mjs') },
  { id: 'yaml', label: 'YAML', aliases: ['yml'], load: () => import('shiki/langs/yaml.mjs') },
  { id: 'zig', label: 'Zig', load: () => import('shiki/langs/zig.mjs') },
]

/** `info` is all that follows the ```, of which the first word names the language. */
export const codeLanguageOf = (info: string | null | undefined) => {
  const name = info?.trim().split(/\s/, 1)[0]?.toLowerCase()
  return codeLanguages.find(({ id, aliases }) => id === name || aliases?.includes(name ?? ''))
}
