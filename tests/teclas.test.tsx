import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { decideKey } from '../hooks/keys'
import type { KeyWhen } from '../hooks/keys'

type On = Parameters<TestBody>[1]

/* ---- a tabela de teclas, direto: o kit nao dispara ui.key num Pane ---- */

const base: KeyWhen = {
  key: '',
  isSearching: false,
  hasQuery: false,
  canGoBack: true,
  hasSkill: true,
}

test('fora da busca, s p v trocam de aba', () => {
  expect(decideKey({ ...base, key: 's' })).toEqual({ do: 'home' })
  expect(decideKey({ ...base, key: 'p' })).toEqual({ do: 'plugins' })
  expect(decideKey({ ...base, key: 'v' })).toEqual({ do: 'favorites' })
})

test('r e f agem sobre a skill em foco, e so onde ha uma', () => {
  expect(decideKey({ ...base, key: 'r' })).toEqual({ do: 'run' })
  expect(decideKey({ ...base, key: 'f' })).toEqual({ do: 'favorite' })
  expect(decideKey({ ...base, key: 'r', hasSkill: false })).toEqual({ do: 'pass' })
  expect(decideKey({ ...base, key: 'f', hasSkill: false })).toEqual({ do: 'pass' })
})

test('b e backspace sobem, e na home seguem adiante', () => {
  expect(decideKey({ ...base, key: 'b' })).toEqual({ do: 'back' })
  expect(decideKey({ ...base, key: 'backspace' })).toEqual({ do: 'back' })
  expect(decideKey({ ...base, key: 'b', canGoBack: false })).toEqual({ do: 'pass' })
})

test('o alterna a ordem em qualquer tela, com ou sem skill em foco', () => {
  expect(decideKey({ ...base, key: 'o' })).toEqual({ do: 'order' })
  // Vale tambem na lista de categorias, onde nao ha skill nenhuma em foco.
  expect(decideKey({ ...base, key: 'o', hasSkill: false })).toEqual({ do: 'order' })
})

test('dentro da busca toda letra vai para o campo', () => {
  for (const key of ['s', 'p', 'v', 'r', 'f', 'b', 'o', '/']) {
    expect(decideKey({ ...base, key, isSearching: true })).toEqual({ do: 'pass' })
  }
})

test('na busca, backspace vazio fecha e com texto apaga', () => {
  expect(decideKey({ ...base, key: 'backspace', isSearching: true, hasQuery: false })).toEqual({
    do: 'search-close',
  })
  expect(decideKey({ ...base, key: 'backspace', isSearching: true, hasQuery: true })).toEqual({
    do: 'pass',
  })
})

test('setas, Enter e teclas com modificador seguem para o Select', () => {
  for (const key of ['up', 'down', 'left', 'right', 'return', 'tab']) {
    expect(decideKey({ ...base, key })).toEqual({ do: 'pass' })
  }
  expect(decideKey({ ...base, key: 'p', ctrl: true })).toEqual({ do: 'pass' })
  expect(decideKey({ ...base, key: 'v', meta: true })).toEqual({ do: 'pass' })
})

/* ---- e o que o kit consegue acionar: os botoes ---- */

const PANE = {
  plugin: 'painel-skills',
  component: 'Pane',
  requestId: 'painel-skills',
  props: {
    title: 'Skills', isFocused: true, bodyColumns: 60, placement: 'dock',
    scroll: { offset: 0, bodyRows: 20 }, view: {},
  },
} as const

const COMMANDS = [
  { name: 'gsap-timeline', description: 'Timelines', source: 'plugin', plugin: 'gsap' },
  { name: 'react-expert', description: 'React', source: 'plugin', plugin: 'fullstack-dev-skills' },
] as const

const start = async ($: Parameters<TestBody>[0], on: On) => {
  const kept: Record<string, unknown> = {}
  on('command.register', () => ({ value: { command: 'painel-skills' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.list', () => ({ value: [...COMMANDS] }))
  on('store.get', (_, e) => ({ value: kept[e.key] }))
  on('store.set', (_, e) => {
    kept[e.key] = e.value

    return { value: undefined }
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  return { kept, ui: await $.ui.mount({ ...PANE, surface: 'terminal' }) }
}

test('fora da busca nao ha campo na tela para engolir as letras', async ($, on) => {
  const { ui } = await start($, on)

  // Era exatamente isto que impedia p e v de funcionarem.
  expect(await ui.find({ key: 'busca' })).toBeUndefined()
  expect(await ui.find({ key: 'buscar' })).toBeDefined()

  await ui.press({ key: 'buscar' })
  expect(await ui.find({ key: 'busca' })).toBeDefined()

  await ui.unmount()
})

test('as abas continuam clicaveis em toda tela', async ($, on) => {
  const { ui } = await start($, on)

  await ui.press({ key: 'tab-plugins' })
  expect((await ui.find({ key: 'tab-plugins' }))?.props.label).toBe('[p Plugins]')
  expect(await ui.find({ key: 'plugins' })).toBeDefined()

  await ui.press({ key: 'tab-fav' })
  expect((await ui.find({ key: 'tab-fav' }))?.props.label).toBe('[v Fav 0]')

  await ui.press({ key: 'tab-skills' })
  expect(await ui.find({ key: 'cats' })).toBeDefined()

  await ui.unmount()
})
