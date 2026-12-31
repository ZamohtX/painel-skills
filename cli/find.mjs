/**
 * Acha skills no disco, pela convencao portatil: uma pasta com SKILL.md e
 * frontmatter `name` e `description`.
 *
 * Nao depende de nenhuma ferramenta em particular. Para uma que guarde as
 * skills noutro canto, aponte --dir para la.
 */

import {
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

/** Onde procurar quando ninguem disser. So entra o que existe. */
export const defaultRoots = (cwd = process.cwd(), home = homedir()) =>
  [
    join(cwd, '.claude', 'skills'),
    join(cwd, '.agents', 'skills'),
    join(cwd, 'skills'),
    join(home, '.claude', 'skills'),
    join(home, '.claude', 'plugins', 'marketplaces'),
    join(home, '.claude', 'plugins', 'cache'),
  ].filter(exists)

const exists = p => {
  try {
    return statSync(p).isDirectory()
  } catch {
    return false
  }
}

/**
 * Le o frontmatter YAML sem dependencia: so `chave: valor` ate o segundo ---.
 * O que vier fora disso e ignorado de proposito; nao somos um parser de YAML.
 */
export const frontmatter = text => {
  if (!text.startsWith('---')) return {}
  const fim = text.indexOf('\n---', 3)
  if (fim < 0) return {}

  const out = {}
  const linhas = text.slice(4, fim).split('\n')
  for (let i = 0; i < linhas.length; i += 1) {
    const raw = linhas[i]
    const corte = raw.indexOf(':')
    if (corte < 1 || /^\s/.test(raw)) continue
    const chave = raw.slice(0, corte).trim()
    let valor = raw.slice(corte + 1).trim()

    // Bloco dobrado ou literal: o valor esta nas linhas indentadas abaixo.
    if (valor === '>' || valor === '|' || valor === '>-' || valor === '|-') {
      const corpo = []
      while (i + 1 < linhas.length && /^\s+\S/.test(linhas[i + 1])) {
        corpo.push(linhas[i + 1].trim())
        i += 1
      }
      valor = corpo.join(valor.startsWith('>') ? ' ' : '\n')
    }
    if (
      valor.length > 1 &&
      ((valor.startsWith('"') && valor.endsWith('"')) ||
        (valor.startsWith("'") && valor.endsWith("'")))
    ) {
      valor = valor.slice(1, -1)
    }
    if (chave !== '') out[chave] = valor
  }

  return out
}

/** O plugin a que a skill pertence: a pasta logo acima de skills/. */
export const pluginOf = (file, root) => {
  const rel = file.slice(root.length).split(/[\\/]/).filter(Boolean)
  const i = rel.lastIndexOf('skills')
  // .../<plugin>/skills/<skill>/SKILL.md, senao a primeira pasta sob a raiz.
  const nome = i > 0 ? rel[i - 1] : rel[0]

  return nome ?? 'sem plugin'
}

/** Pastas grandes que nunca guardam SKILL.md: pular poupa segundos. */
const PESADAS = new Set([
  'node_modules', 'dist', 'build', 'out', 'target', 'vendor', 'coverage',
  '__pycache__', 'venv', 'site-packages',
])

const isDir = p => {
  try {
    // statSync segue link simbolico; dirent.isDirectory() nao, e a maioria das
    // skills e instalada como link. Pular link era esconder quase tudo.
    return statSync(p).isDirectory()
  } catch {
    return false
  }
}

const walk = function* (dir, depth, seen) {
  if (depth > 8) return
  let real
  try {
    real = realpathSync(dir)
  } catch {
    return
  }
  if (seen.has(real)) return
  seen.add(real)

  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.') && entry.name !== '.claude') continue
    if (PESADAS.has(entry.name)) continue
    const full = join(dir, entry.name)
    if (entry.name === 'SKILL.md' && !entry.isDirectory()) yield full
    else if (isDir(full)) yield* walk(full, depth + 1, seen)
  }
}

/** Toda skill achada sob essas raizes, sem repetir nome. */
export const findSkills = roots => {
  const porNome = new Map()
  // Vale entre as raizes: os links apontam de uma para outra, e sem isto a
  // mesma arvore e percorrida varias vezes.
  const seen = new Set()

  for (const root of roots) {
    for (const file of walk(root, 0, seen)) {
      let meta
      try {
        meta = frontmatter(readFileSync(file, 'utf8'))
      } catch {
        continue
      }
      const name = meta.name
      if (typeof name !== 'string' || name === '') continue
      if (porNome.has(name)) continue

      porNome.set(name, {
        name,
        description: meta.description ?? '',
        plugin: pluginOf(file, root),
        file,
      })
    }
  }

  return [...porNome.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/* ------------------------------------------------------------------- cache */

/**
 * Varrer as raizes custa segundos: sao repositorios inteiros, e so um punhado
 * de arquivos interessa. Um CLI que se abre o tempo todo nao pode pagar isso a
 * cada vez, entao o resultado fica em disco. `--refresh` ignora o cache.
 */

const VERSAO = 1
const VALIDADE = 24 * 60 * 60 * 1000

export const cachePath = (home = homedir()) =>
  join(process.env.PAINEL_SKILLS_HOME ?? join(home, '.painel-skills'), 'catalog.json')

export const loadCache = (roots, now = Date.now(), path = cachePath()) => {
  try {
    const o = JSON.parse(readFileSync(path, 'utf8'))
    if (o.version !== VERSAO) return null
    if (now - o.when > VALIDADE) return null
    if (JSON.stringify(o.roots) !== JSON.stringify(roots)) return null
    if (!Array.isArray(o.skills)) return null

    return o.skills
  } catch {
    return null
  }
}

export const saveCache = (roots, skills, now = Date.now(), path = cachePath()) => {
  try {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, JSON.stringify({ version: VERSAO, when: now, roots, skills }))
  } catch {
    // Sem poder gravar, segue sem cache: lento, mas funciona.
  }
}

/** O catalogo, do cache quando der. Devolve tambem se veio do cache. */
export const catalog = ({ roots, refresh = false } = {}) => {
  const where = roots ?? defaultRoots()
  if (!refresh) {
    const kept = loadCache(where)
    if (kept !== null) return { skills: kept, roots: where, cached: true }
  }

  const skills = findSkills(where)
  saveCache(where, skills)

  return { skills, roots: where, cached: false }
}
