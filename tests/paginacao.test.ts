import { expect, test } from 'claude-code/testing'

import { PAGE, paged } from '../hooks/paging'

const make = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ value: `v${i}`, label: `l${i}` }))

test('nunca passa de 64 opcoes, que e o limite do Select', () => {
  expect(PAGE).toBeLessThanOrEqual(64)
  for (const n of [1, 60, 61, 75, 126, 599]) {
    expect(paged(make(n), 'v0').slice.length).toBeLessThanOrEqual(64)
  }
})

test('a pagina sai do item em foco, entao o value esta sempre na pagina', () => {
  const todas = make(599)
  for (const alvo of ['v0', 'v59', 'v60', 'v300', 'v598']) {
    const p = paged(todas, alvo)
    expect(p.slice.some(o => o.value === alvo)).toBe(true)
  }
})

test('as bordas nao oferecem pagina que nao existe', () => {
  const p0 = paged(make(599), 'v0')
  expect(p0.prev).toBeUndefined()
  expect(p0.next).toBe('v60')

  const pUlt = paged(make(599), 'v598')
  expect(pUlt.page).toBe(pUlt.pages - 1)
  expect(pUlt.next).toBeUndefined()
  expect(pUlt.prev).toBeDefined()
})

test('uma lista que cabe numa pagina nao oferece navegacao', () => {
  const p = paged(make(10), 'v3')
  expect(p.pages).toBe(1)
  expect(p.prev).toBeUndefined()
  expect(p.next).toBeUndefined()
})

test('um valor que nao esta na lista cai na primeira pagina', () => {
  const p = paged(make(599), 'nao-existe')
  expect(p.page).toBe(0)
  expect(p.slice[0]?.value).toBe('v0')
})
