import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

type On = Parameters<TestBody>[1]

const COLS = 60
const ROWS = 24

const PANE = {
  plugin: 'painel-skills',
  component: 'Pane',
  requestId: 'painel-skills',
  props: {
    title: 'Skills', isFocused: true, bodyColumns: COLS, placement: 'dock',
    scroll: { offset: 0, bodyRows: ROWS }, view: {},
  },
} as const

/** Uma descricao longa como a do figma-implement-motion, que estourou a tela. */
const LONGA =
  'Translates Figma motion and animations into production-ready application code. ' +
  'Use when implementing animation/motion from a Figma design - user mentions ' +
  '"implement this motion", "add animation from Figma", "animate this component", ' +
  'provides a Figma URL whose node is animated, or when get_design_context returns ' +
  'motion data or instructs you to call get_motion_context.'

const COMMANDS = [
  { name: 'figma:figma-implement-motion', description: LONGA, source: 'plugin', plugin: 'figma' },
  { name: 'gsap-timeline', description: 'Timelines', source: 'plugin', plugin: 'gsap' },
  { name: 'react-expert', description: 'React', source: 'plugin', plugin: 'fullstack-dev-skills' },
] as const

const engineFor = (on: On) => {
  on('command.register', () => ({ value: { command: 'painel-skills' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.list', () => ({ value: [...COMMANDS] }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
}

type Node = { type: string; props?: Record<string, unknown>; children?: Node[] }

/** Toda Text da arvore, com o que a limita. */
const texts = (n: Node): Node[] => [
  ...(n.type === 'Text' ? [n] : []),
  ...(n.children ?? []).flatMap(texts),
]

const findAllOfType = (n: Node, type: string): Node[] => [
  ...(n.type === type ? [n] : []),
  ...(n.children ?? []).flatMap(c => findAllOfType(c, type)),
]

test('nenhuma Text pode transbordar: toda uma tem wrap e maxLines', async ($, on) => {
  engineFor(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  for (const where of ['home', 'cat', 'sub', 'plugins', 'plugin', 'favorites'] as const) {
    if (where === 'cat') await ui.select({ key: 'cats', value: 'Design' })
    if (where === 'sub') await ui.select({ key: 'subs', value: 'Design/Motion e animacao' })
    if (where === 'plugins') await ui.press({ key: 'tab-plugins' })
    if (where === 'plugin') await ui.select({ key: 'plugins', value: 'figma' })
    if (where === 'favorites') await ui.press({ key: 'tab-fav' })

    const tree = (await ui.drawn()) as unknown as Node
    for (const t of texts(tree)) {
      const p = t.props ?? {}
      expect(
        p['wrap'] === 'truncate-end' || (p['wrap'] === 'wrap' && typeof p['maxLines'] === 'number'),
      ).toBe(true)
      expect(typeof p['maxLines']).toBe('number')
    }
  }

  await ui.unmount()
})

test('a descricao gigante fica presa em 4 linhas', async ($, on) => {
  engineFor(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  await ui.select({ key: 'cats', value: 'Design' })
  await ui.select({ key: 'subs', value: 'Design/Motion e animacao' })
  await ui.select({ key: 'skills', value: 'figma:figma-implement-motion' })

  const tree = (await ui.drawn()) as unknown as Node
  const longa = texts(tree).find(t => String((t.children?.[0] as unknown) ?? '').includes('Translates'))
  expect(longa?.props?.['maxLines']).toBe(4)

  await ui.unmount()
})

test('o rodape existe em toda tela: abas sempre desenhadas', async ($, on) => {
  engineFor(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  for (const step of ['home', 'cat', 'sub', 'plugins', 'favorites'] as const) {
    if (step === 'cat') await ui.select({ key: 'cats', value: 'Design' })
    if (step === 'sub') await ui.select({ key: 'subs', value: 'Design/Motion e animacao' })
    if (step === 'plugins') await ui.press({ key: 'tab-plugins' })
    if (step === 'favorites') await ui.press({ key: 'tab-fav' })

    expect(await ui.find({ key: 'tab-skills' })).toBeDefined()
    expect(await ui.find({ key: 'tab-plugins' })).toBeDefined()
    expect(await ui.find({ key: 'tab-fav' })).toBeDefined()
    expect(await ui.find({ key: 'buscar' })).toBeDefined()
  }

  await ui.unmount()
})

test('a lista aparece uma vez so: um Select por tela, sem copia em texto', async ($, on) => {
  engineFor(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  await ui.select({ key: 'cats', value: 'Design' })
  const tree = (await ui.drawn()) as unknown as Node

  expect(findAllOfType(tree, 'Select')).toHaveLength(1)
  // As subcategorias aparecem nas opcoes do Select, e nao soltas em Text.
  const soltas = texts(tree).filter(t =>
    String((t.children?.[0] as unknown) ?? '').includes('Estilos visuais'),
  )
  expect(soltas).toHaveLength(0)

  await ui.unmount()
})

test('a tela vazia ainda desenha: titulo, aviso e os controles', async ($, on) => {
  engineFor(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  // Sem favoritas, a aba fica vazia: era a tela que aparecia totalmente em branco.
  await ui.press({ key: 'tab-fav' })

  expect(await ui.find({ type: 'Text', text: /Favoritas/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Nenhuma favorita ainda/ })).toBeDefined()
  expect(await ui.find({ key: 'tab-skills' })).toBeDefined()
  expect(await ui.find({ key: 'buscar' })).toBeDefined()

  await ui.unmount()
})
