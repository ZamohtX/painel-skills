/**
 * O catalogo categorizado: as mesmas telas do painel, sem motor nenhum.
 * Puro, sem tocar em disco nem em terminal, para poder ser testado direto.
 */

import { guess } from './topics.mjs'

/** Cada skill com os topicos que as regras derem. */
export const tag = skills =>
  skills.map(s => ({ ...s, topics: guess(s.plugin, s.name) }))

const catOf = t => t.slice(0, t.indexOf('/'))
const subOf = t => t.slice(t.indexOf('/') + 1)

export const catsIn = items => {
  const counts = new Map()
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

export const subsIn = (items, cat) => {
  const counts = new Map()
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

export const inCat = (item, cat) => item.topics.some(t => catOf(t) === cat)

export const search = (items, q) => {
  const needle = q.trim().toLowerCase()
  if (needle === '') return []

  return items.filter(s => `${s.name} ${s.description}`.toLowerCase().includes(needle))
}

/** A arvore inteira, para quem quer o catalogo de uma vez (--json). */
export const tree = items =>
  catsIn(items).map(({ cat, count }) => ({
    category: cat,
    count,
    subcategories: subsIn(items, cat).map(({ sub, topic, count: n }) => ({
      subcategory: sub,
      count: n,
      skills: items
        .filter(s => s.topics.includes(topic))
        .map(s => ({ name: s.name, description: s.description, plugin: s.plugin, file: s.file })),
    })),
  }))

/** As que nenhuma regra alcancou: honestidade sobre a cobertura. */
export const untagged = items => items.filter(s => s.topics.length === 0)
