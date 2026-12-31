#!/usr/bin/env node
/**
 * Gera cli/topics.mjs a partir de hooks/topics.ts.
 *
 * O plugin e o navegador de linha de comando classificam pelas MESMAS regras.
 * O plugin roda no motor do Claude Code, que le TypeScript; o navegador roda em
 * qualquer node, inclusive antigo, e por isso recebe JavaScript puro. A regra
 * mora num lugar so, e um teste reclama se os dois sairem de sincronia.
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const fonte = join(here, '..', 'hooks', 'topics.ts')
const alvo = join(here, 'topics.mjs')

export const gerar = (ts) => {
  const cores = [...ts.matchAll(/^ {2}\['([^']+)', '([^']+)'\],$/gm)].map(m => [m[1], m[2]])
  const regras = [...ts.matchAll(/^ {2}t\('([^']+)', '([^']+)', (\/.*\/)\),$/gm)]

  if (cores.length === 0) throw new Error('nenhuma cor lida de topics.ts')
  if (regras.length === 0) throw new Error('nenhuma regra lida de topics.ts')

  return `// GERADO por cli/gen-topics.mjs a partir de hooks/topics.ts. Nao editar aqui.
// Para mudar uma regra, edite hooks/topics.ts e rode: node cli/gen-topics.mjs

const CORES = new Map([
${cores.map(([cat, cor]) => `  ['${cat}', '${cor}'],`).join('\n')}
])

export const colorOf = cat => CORES.get(cat) ?? 'gray'

export const TOPICS = [
${regras.map(m => `  { cat: '${m[1]}', sub: '${m[2]}', test: ${m[3]} },`).join('\n')}
]

/** Todos os topicos que casam com o nome: a mesma funcao do plugin. */
export const guess = (plugin, name) => {
  const hay = ((plugin || '') + ':' + name).toLowerCase()

  return TOPICS.filter(t => t.test.test(hay)).map(t => t.cat + '/' + t.sub)
}
`
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const saida = gerar(readFileSync(fonte, 'utf8'))
  writeFileSync(alvo, saida)
  const n = (saida.match(/^ {2}\{ cat:/gm) ?? []).length
  console.log(`cli/topics.mjs gerado: ${n} regras`)
}
