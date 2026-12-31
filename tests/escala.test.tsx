import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

type On = Parameters<TestBody>[1]

const PANE = {
  plugin: 'painel-skills',
  component: 'Pane',
  requestId: 'painel-skills',
  props: {
    title: 'Skills', isFocused: true, bodyColumns: 60, placement: 'dock',
    scroll: { offset: 0, bodyRows: 20 }, view: {},
  },
} as const

/**
 * 599 skills em 75 plugins: a escala real da maquina do Thomaz.
 * Os nomes casam com as regras, para as categorias encherem de verdade.
 */
const BASES = [
  'react-expert', 'nestjs-expert', 'postgres-pro', 'playwright-expert',
  'gsap-timeline', 'figma-use', 'adobe-fonts', 'ig-caption-writer',
  'semgrep-rule', 'anypdf',
]

const MUITOS = Array.from({ length: 599 }, (_, i) => ({
  name: `${BASES[i % BASES.length]}-${i}`,
  description: `Descricao da skill numero ${i}, com texto suficiente para ocupar espaco.`,
  source: 'plugin' as const,
  plugin: `plugin-${i % 75}`,
}))

const start = async ($: Parameters<TestBody>[0], on: On) => {
  on('command.register', () => ({ value: { command: 'painel-skills' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.list', () => ({ value: MUITOS }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  return $.ui.mount({ ...PANE, surface: 'terminal' })
}

test('com 599 skills a home desenha, e nenhum Select passa de 64', async ($, on) => {
  const ui = await start($, on)

  const cats = await ui.find({ key: 'cats' })
  expect(cats).toBeDefined()
  expect((cats?.props.options as unknown[]).length).toBeLessThanOrEqual(64)
  expect(await ui.find({ key: 'tab-plugins' })).toBeDefined()

  await ui.unmount()
})

test('uma subcategoria com mais de 64 skills vem paginada e nao some', async ($, on) => {
  const ui = await start($, on)

  await ui.select({ key: 'cats', value: 'Desenvolvimento' })
  const subs = await ui.find({ key: 'subs' })
  expect(subs).toBeDefined()

  await ui.select({ key: 'subs', value: 'Desenvolvimento/Back-end' })
  const skills = await ui.find({ key: 'skills' })
  expect(skills).toBeDefined()
  expect((skills?.props.options as unknown[]).length).toBeLessThanOrEqual(64)

  // Os controles continuam na tela, que era o sintoma do pane em branco.
  expect(await ui.find({ key: 'tab-skills' })).toBeDefined()
  expect(await ui.find({ key: 'voltar' })).toBeDefined()

  await ui.unmount()
})

test('75 plugins nao estouram o Select da aba de plugins', async ($, on) => {
  const ui = await start($, on)

  await ui.press({ key: 'tab-plugins' })
  const cats = await ui.find({ key: 'plugins' })
  expect(cats).toBeDefined()
  expect((cats?.props.options as unknown[]).length).toBeLessThanOrEqual(64)

  // Dentro de uma categoria: 60 plugins, exatamente o tamanho da pagina.
  await ui.select({ key: 'plugins', value: 'Desenvolvimento' })
  const mine = await ui.find({ key: 'plugincat' })
  expect((mine?.props.options as unknown[]).length).toBe(60)
  // Cabendo numa pagina, nao oferece navegacao que nao leva a lugar nenhum.
  expect(await ui.find({ key: 'pag-prox' })).toBeUndefined()
  expect(await ui.find({ key: 'voltar' })).toBeDefined()

  await ui.unmount()
})
