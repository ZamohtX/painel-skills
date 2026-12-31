/**
 * A taxonomia vista pelo que existe, nao por uma lista fechada.
 *
 * Os topicos da tabela de regras e os que o modelo inventa convivem aqui: tudo
 * e a string "Categoria/Subcategoria", e as telas se montam a partir do que
 * aparece de fato. Assim o modelo pode dividir livremente.
 */

export type Tagged = { name: string; topics: string[] }

const catOf = (topic: string) => topic.slice(0, topic.indexOf('/'))
const subOf = (topic: string) => topic.slice(topic.indexOf('/') + 1)

/** As categorias presentes, com quantos itens cada uma, em ordem de tamanho. */
export const catsIn = (items: readonly Tagged[]): { cat: string; count: number }[] => {
  const counts = new Map<string, number>()
  for (const item of items) {
    for (const cat of new Set(item.topics.map(catOf))) {
      if (cat === '') continue
      counts.set(cat, (counts.get(cat) ?? 0) + 1)
    }
  }

  return [...counts.entries()]
    .map(([cat, count]) => ({ cat, count }))
    .sort((a, b) => b.count - a.count || a.cat.localeCompare(b.cat))
}

/** As subcategorias presentes dentro de uma categoria. */
export const subsIn = (
  items: readonly Tagged[],
  cat: string,
): { topic: string; sub: string; count: number }[] => {
  const counts = new Map<string, number>()
  for (const item of items) {
    for (const topic of new Set(item.topics)) {
      if (catOf(topic) !== cat) continue
      counts.set(topic, (counts.get(topic) ?? 0) + 1)
    }
  }

  return [...counts.entries()]
    .map(([topic, count]) => ({ topic, sub: subOf(topic), count }))
    .sort((a, b) => b.count - a.count || a.sub.localeCompare(b.sub))
}

export const inCat = (item: Tagged, cat: string) =>
  cat === '' ? item.topics.length === 0 : item.topics.some(t => catOf(t) === cat)

export { catOf, subOf }
