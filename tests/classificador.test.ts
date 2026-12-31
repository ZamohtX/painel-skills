import { expect, test } from 'claude-code/testing'

import { accept, promptFor } from '../hooks/classify'

const asked = [
  { name: 'alfa', about: 'faz alfa' },
  { name: 'beta', about: 'faz beta' },
]

test('o prompt mostra as categorias existentes e manda reaproveitar', () => {
  const p = promptFor(asked, ['Design', 'Seguranca'])
  expect(p).toContain('- Design')
  expect(p).toContain('- Seguranca')
  expect(p).toContain('Reaproveite')
  expect(p).toContain('Crie uma categoria nova apenas para o que as de cima nao cobrem')
})

test('sem categoria nenhuma ainda, o prompt diz isso em vez de mentir', () => {
  expect(promptFor(asked, [])).toContain('(nenhuma ainda)')
})

test('aceita topico livre, inclusive categoria que nao existia', () => {
  const got = accept(
    JSON.stringify({
      items: [{ name: 'alfa', topics: ['Robotica/Controle de servos'], about: 'move servos' }],
    }),
    asked,
  )
  expect(got).toEqual([
    { name: 'alfa', topics: ['Robotica/Controle de servos'], about: 'move servos' },
  ])
})

test('descarta item que ninguem perguntou', () => {
  const got = accept(
    JSON.stringify({ items: [{ name: 'gama', topics: ['A/1'], about: 'x' }] }),
    asked,
  )
  expect(got).toEqual([])
})

test('descarta topico sem as duas camadas', () => {
  const got = accept(
    JSON.stringify({ items: [{ name: 'alfa', topics: ['Design', 'A/', '/B', 'A/1'], about: '' }] }),
    asked,
  )
  expect(got[0]?.topics).toEqual(['A/1'])
})

test('nao passa de 3 topicos por item', () => {
  const got = accept(
    JSON.stringify({ items: [{ name: 'alfa', topics: ['A/1', 'B/2', 'C/3', 'D/4'], about: '' }] }),
    asked,
  )
  expect(got[0]?.topics.length).toBe(3)
})

test('resposta torta nao derruba nada', () => {
  expect(accept('{}', asked)).toEqual([])
  expect(accept(JSON.stringify({ items: [null, 7, 'x'] }), asked)).toEqual([])
})
