/**
 * Quantas vezes cada skill foi usada, e quando foi a ultima.
 *
 * "Mais usadas" so existe se alguem contar. Conta aqui quem entrega a skill
 * de verdade: `run`, o `skills_get` do MCP, o `prompts/get`, e o copiar do
 * navegador. Abrir a tela da skill nao conta -- navegar nao e usar, e inflar o
 * contador por navegacao faria a ordem "mais usadas" virar "mais passeadas".
 *
 * Fica no mesmo lugar do cache, em arquivo separado: o cache expira em 24h e e
 * jogado fora, e o historico de uso nao pode ir junto.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

const VERSAO = 1

/**
 * Onde fica a contagem.
 *
 * PAINEL_SKILLS_HOME existe por um motivo concreto: sem ele, qualquer teste que
 * passe por prompts/get ou skills_get grava na contagem de verdade de quem
 * estiver rodando -- foi o que aconteceu, e a maquina ficou com uma skill de
 * mentira no historico. Teste aponta esta variavel para uma pasta temporaria.
 */
export const usagePath = (home = homedir()) =>
  join(process.env.PAINEL_SKILLS_HOME ?? join(home, '.painel-skills'), 'usage.json')

/** O que esta gravado, ou o vazio. Nunca lanca: uso e enfeite, nao requisito. */
export const load = (path = usagePath()) => {
  try {
    const o = JSON.parse(readFileSync(path, 'utf8'))
    if (o.version !== VERSAO || typeof o.counts !== 'object' || o.counts === null) {
      return { counts: {}, order: '' }
    }

    return { counts: o.counts, order: typeof o.order === 'string' ? o.order : '' }
  } catch {
    return { counts: {}, order: '' }
  }
}

const save = (dados, path) => {
  try {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, JSON.stringify({ version: VERSAO, ...dados }))

    return true
  } catch {
    // Sem poder gravar, a contagem se perde e o resto funciona igual.
    return false
  }
}

/** Marca um uso de `name`. Devolve o estado novo. */
export const bump = (name, now = Date.now(), path = usagePath()) => {
  const dados = load(path)
  const antes = dados.counts[name]
  const n = typeof antes?.n === 'number' ? antes.n : 0

  const novo = { ...dados, counts: { ...dados.counts, [name]: { n: n + 1, last: now } } }
  save(novo, path)

  return novo
}

/** A ordem que a pessoa escolheu da ultima vez, se escolheu alguma. */
export const savedOrder = (path = usagePath()) => load(path).order

export const saveOrder = (order, path = usagePath()) =>
  save({ ...load(path), order }, path)
