import { expect, test } from 'claude-code/testing'

import { catsIn, inCat, subsIn } from '../hooks/taxonomy'

const items = [
  { name: 'a', topics: ['Desenvolvimento/Front-end', 'Design/UI e UX'] },
  { name: 'b', topics: ['Desenvolvimento/Front-end'] },
  { name: 'c', topics: ['Desenvolvimento/Back-end'] },
  { name: 'd', topics: [] },
  // Um topico que o modelo inventou, fora de qualquer tabela.
  { name: 'e', topics: ['Robotica/Controle de servos'] },
]

test('as categorias saem do que existe, inclusive as que o modelo inventou', () => {
  const cats = catsIn(items)
  expect(cats[0]).toEqual({ cat: 'Desenvolvimento', count: 3 })
  expect(cats.map(c => c.cat)).toContain('Robotica')
  expect(cats.map(c => c.cat)).not.toContain('')
})

test('uma skill em duas categorias conta nas duas, e uma vez em cada', () => {
  const cats = catsIn([{ name: 'x', topics: ['A/1', 'A/2', 'B/1'] }])
  expect(cats).toEqual([
    { cat: 'A', count: 1 },
    { cat: 'B', count: 1 },
  ])
})

test('as subcategorias saem dos topicos presentes naquela categoria', () => {
  const subs = subsIn(items, 'Desenvolvimento')
  expect(subs.map(s => s.sub)).toEqual(['Front-end', 'Back-end'])
  expect(subs[0]?.count).toBe(2)
})

test('sem topico nenhum, o item cai na categoria vazia', () => {
  expect(inCat({ name: 'd', topics: [] }, '')).toBe(true)
  expect(inCat({ name: 'a', topics: ['A/1'] }, '')).toBe(false)
  expect(inCat({ name: 'a', topics: ['A/1'] }, 'A')).toBe(true)
})
