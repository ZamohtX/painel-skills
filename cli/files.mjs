/**
 * Os arquivos que acompanham uma skill.
 *
 * Ate aqui a gente entregava o caminho da pasta e torcia para o agente do outro
 * lado conseguir ler o disco. Quando o servidor MCP roda noutra maquina, ou a
 * ferramenta nao da sistema de arquivos para o agente, aquilo virava referencia
 * morta: a skill mandava ler reference.md e ninguem conseguia. Entao o servidor
 * le e entrega.
 *
 * Ler arquivo por caminho que veio de fora pede cuidado: `under` e o unico
 * portao, e esta testado contra ../ e contra link simbolico que sai da pasta.
 */

import { readFileSync, readdirSync, realpathSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'

/** Nunca entregamos arquivo gigante nem binario para dentro de um prompt. */
const MAX_BYTES = 256 * 1024

const BINARIO = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.pdf', '.zip', '.gz',
  '.tar', '.mp4', '.mp3', '.wav', '.woff', '.woff2', '.ttf', '.otf', '.exe',
  '.dll', '.so', '.dylib', '.wasm', '.bin',
])

const SCRIPT = new Set(['.sh', '.bash', '.ps1', '.py', '.js', '.mjs', '.cjs', '.rb'])

const extOf = nome => {
  const i = nome.lastIndexOf('.')

  return i < 0 ? '' : nome.slice(i).toLowerCase()
}

/**
 * O caminho absoluto de `rel` dentro de `base`, ou null se escapar.
 *
 * Confere duas vezes porque sao dois ataques diferentes: resolve() mata o
 * "../../etc/passwd", e realpath() mata o link simbolico que aponta para fora e
 * que resolve() nao tem como enxergar.
 */
export const under = (base, rel) => {
  if (typeof rel !== 'string' || rel === '') return null
  // Caminho absoluto vindo de fora nunca e aceito: a pergunta e sempre
  // "que arquivo desta skill", e nunca "que arquivo desta maquina".
  if (/^([a-zA-Z]:[\\/]|[\\/])/.test(rel)) return null

  const raiz = resolve(base)
  const alvo = resolve(raiz, rel)

  const dentro = p => {
    const r = relative(raiz, p)

    return r !== '' && !r.startsWith('..') && !r.startsWith(`..${sep}`)
  }

  if (!dentro(alvo)) return null

  try {
    // A pasta tambem passa por realpath: a propria skill costuma ser um link.
    const raizReal = realpathSync(raiz)
    const alvoReal = realpathSync(alvo)
    const r = relative(raizReal, alvoReal)
    if (r !== '' && (r.startsWith('..') || r.startsWith(`..${sep}`))) return null
  } catch {
    // Nao existe ainda: resolve() ja garantiu que esta sob a raiz.
    return alvo
  }

  return alvo
}

const walk = function* (dir, base, depth = 0) {
  if (depth > 4) return
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    if (entry.name === 'node_modules') continue
    const full = join(dir, entry.name)
    let st
    try {
      st = statSync(full)
    } catch {
      continue
    }
    if (st.isDirectory()) yield* walk(full, base, depth + 1)
    else if (st.isFile()) {
      yield {
        path: relative(base, full).split(sep).join('/'),
        bytes: st.size,
        script: SCRIPT.has(extOf(entry.name)),
        binary: BINARIO.has(extOf(entry.name)),
      }
    }
  }
}

/** Tudo que acompanha a skill, com tamanho, e quais sao scripts. */
export const bundleOf = skill => {
  const base = dirname(skill.file)
  const files = [...walk(base, base)].sort((a, b) => a.path.localeCompare(b.path))

  return {
    dir: base,
    files,
    scripts: files.filter(f => f.script).map(f => f.path),
    bytes: files.reduce((n, f) => n + f.bytes, 0),
  }
}

/** Um arquivo da skill, pelo caminho relativo. Nunca de fora dela. */
export const readFileOf = (skill, rel) => {
  const base = dirname(skill.file)
  const alvo = under(base, rel)
  if (alvo === null) {
    return { erro: `"${rel}" esta fora da pasta da skill; so entrego arquivo dela.` }
  }

  let st
  try {
    st = statSync(alvo)
  } catch {
    return { erro: `${skill.name} nao tem "${rel}".` }
  }
  if (st.isDirectory()) return { erro: `"${rel}" e uma pasta, nao um arquivo.` }
  if (BINARIO.has(extOf(alvo))) {
    return { erro: `"${rel}" e binario (${st.size} bytes); nao da para por em texto.` }
  }
  if (st.size > MAX_BYTES) {
    return { erro: `"${rel}" tem ${st.size} bytes, acima do limite de ${MAX_BYTES}.` }
  }

  try {
    return { text: readFileSync(alvo, 'utf8'), path: alvo, bytes: st.size }
  } catch {
    return { erro: `nao consegui ler "${rel}".` }
  }
}
