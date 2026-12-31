/**
 * As tres ordens, e a pontuacao de relevancia.
 *
 * Puro de proposito, e sem importar nada: ordem e a coisa mais facil de errar
 * em silencio, e a unica forma de provar que "mais usadas" esta certa e poder
 * mandar contagens de mentira e conferir a saida.
 *
 * Sem import tambem porque este arquivo e o unico lugar onde a ordem mora: o
 * plugin importa ele direto (hooks/order.ts), e o motor do Claude Code so
 * carrega arquivo que nao toque em disco. As contagens chegam como dado, de
 * quem as guarda: cli/usage.mjs no terminal, $.store no plugin.
 */

/** Quantas vezes, para a ordenacao. 0 para o que nunca foi usado. */
export const countOf = (counts, name) => {
  const e = counts[name]

  return typeof e?.n === 'number' ? e.n : 0
}

export const lastOf = (counts, name) => {
  const e = counts[name]

  return typeof e?.last === 'number' ? e.last : 0
}

export const ORDERS = ['relevancia', 'uso', 'alfabetica']

export const LABEL = {
  relevancia: 'relevancia',
  uso: 'mais usadas',
  alfabetica: 'A-Z',
}

/** A proxima da roda; de qualquer coisa estranha, volta para a primeira. */
export const nextOrder = atual => {
  const i = ORDERS.indexOf(atual)

  return ORDERS[(i + 1) % ORDERS.length] ?? ORDERS[0]
}

export const isOrder = o => ORDERS.includes(o)

/**
 * O quanto a skill casa com a busca.
 *
 * Substring crua tratava "test" no meio de uma descricao igual a uma skill
 * chamada "test". A escada abaixo e grosseira, mas poe o nome acima da
 * descricao e o comeco acima do meio, que e o que a pessoa espera ao digitar.
 * 0 quer dizer que nao casa.
 */
export const score = (skill, q) => {
  const needle = q.trim().toLowerCase()
  if (needle === '') return 0

  const nome = skill.name.toLowerCase()
  const desc = (skill.description ?? '').toLowerCase()
  const plugin = (skill.plugin ?? '').toLowerCase()

  let pontos = 0

  if (nome === needle) pontos = 1000
  else if (nome.startsWith(needle)) pontos = 500
  else if (palavra(nome, needle)) pontos = 300
  else if (nome.includes(needle)) pontos = 200

  if (pontos === 0) {
    if (palavra(desc, needle)) pontos = 80
    else if (desc.includes(needle)) pontos = 40
    else if (plugin.includes(needle)) pontos = 20
    else return 0
  } else {
    // Casar nos dois lugares e melhor que casar so no nome.
    if (desc.includes(needle)) pontos += 25
  }

  // Nome curto que casa e mais provavel de ser o alvo que um nome longo:
  // "test" contra "test" vence "test" contra "testing-handbook-generator".
  pontos += Math.max(0, 20 - skill.name.length)

  return pontos
}

/** A busca casa a palavra inteira, nao so um pedaco dela. */
const palavra = (texto, needle) => {
  let de = texto.indexOf(needle)
  while (de >= 0) {
    const antes = de === 0 ? '' : texto[de - 1]
    const depois = texto[de + needle.length] ?? ''
    if (!/[a-z0-9]/.test(antes ?? '') && !/[a-z0-9]/.test(depois)) return true
    de = texto.indexOf(needle, de + 1)
  }

  return false
}

/**
 * Ordena uma lista de skills.
 *
 * `relevancia` sem busca nenhuma nao quer dizer nada, entao devolve a ordem em
 * que vieram -- que e a do catalogo, ja agrupada. Fingir uma pontuacao ali
 * seria so embaralhar.
 */
export const sortBy = (items, order, { query = '', counts = {} } = {}) => {
  const lista = [...items]

  if (order === 'alfabetica') {
    return lista.sort((a, b) => a.name.localeCompare(b.name))
  }

  if (order === 'uso') {
    return lista.sort(
      (a, b) =>
        countOf(counts, b.name) - countOf(counts, a.name) ||
        lastOf(counts, b.name) - lastOf(counts, a.name) ||
        a.name.localeCompare(b.name),
    )
  }

  if (query.trim() === '') return lista

  return lista.sort(
    (a, b) =>
      score(b, query) - score(a, query) ||
      countOf(counts, b.name) - countOf(counts, a.name) ||
      a.name.localeCompare(b.name),
  )
}

/** Busca ranqueada: so o que casa, na ordem pedida. */
export const rank = (items, query, { order = 'relevancia', counts = {} } = {}) => {
  const casam = items.filter(s => score(s, query) > 0)

  return sortBy(casam, order, { query, counts })
}
