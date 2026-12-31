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

const COMMANDS = [
  { name: 'react-expert', description: 'React', source: 'plugin', plugin: 'fullstack-dev-skills' },
  { name: 'gsap-timeline', description: 'Timelines', source: 'plugin', plugin: 'gsap' },
] as const

const seed = (on: On) => {
  on('command.register', () => ({ value: { command: 'painel-skills' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.list', () => ({ value: [...COMMANDS] }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
}

const APPS = ['vscode', 'desktop', 'mobile'] as const

test('o painel desenha em toda superficie, com as abas e o seletor', async ($, on) => {
  seed(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  for (const surface of ['terminal', ...APPS] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })

    expect(await ui.find({ key: 'cats' })).toBeDefined()
    expect(await ui.find({ key: 'tab-skills' })).toBeDefined()
    expect(await ui.find({ key: 'tab-plugins' })).toBeDefined()
    expect(await ui.find({ key: 'tab-fav' })).toBeDefined()
    expect(await ui.find({ key: 'buscar' })).toBeDefined()

    await ui.unmount()
  }
})

test('fora do terminal as abas sao botoes de verdade, sem colchete', async ($, on) => {
  seed(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  for (const surface of APPS) {
    const ui = await $.ui.mount({ ...PANE, surface })

    const skills = await ui.find({ key: 'tab-skills' })
    // Botao nativo: o rotulo e prop, e a aba atual e a primaria.
    expect(skills?.props.label).toBe('Skills')
    expect(skills?.props.variant).toBe('primary')
    expect((await ui.find({ key: 'tab-plugins' }))?.props.variant).toBe('secondary')
    expect(skills?.props.plain).toBeUndefined()

    // Nada de marcador de terminal na tela.
    expect(await ui.find({ type: 'Text', text: /\[s Skills\]/ })).toBeUndefined()

    await ui.unmount()
  }
})

test('no terminal continua o marcador de tecla, que la funciona', async ($, on) => {
  seed(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /\[s Skills\]/ })).toBeDefined()
  expect((await ui.find({ key: 'tab-skills' }))?.props.plain).toBe(true)

  await ui.unmount()
})

test('fora do terminal nao se promete atalho que o motor nao levanta', async ($, on) => {
  seed(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  for (const surface of APPS) {
    const ui = await $.ui.mount({ ...PANE, surface })

    // ui.key so e levantado no terminal: anunciar tecla aqui seria mentira.
    expect(await ui.find({ type: 'Text', text: /setas escolhem/ })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: /r rodar/ })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: /\/ buscar/ })).toBeUndefined()
    expect((await ui.find({ key: 'buscar' }))?.props.label).toBe('Buscar')

    await ui.unmount()
  }
})

test('navegar e rodar funciona pelo clique em toda superficie', async ($, on) => {
  seed(on)
  const asked: string[] = []
  on('command.run', (_, e) => {
    asked.push(e.command)

    return { text: 'ok' }
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  for (const surface of APPS) {
    const ui = await $.ui.mount({ ...PANE, surface })

    // O estado e da sessao, nao da montagem: volta para a home antes de medir.
    await ui.press({ key: 'tab-skills' })
    await ui.select({ key: 'cats', value: 'Design' })
    await ui.select({ key: 'subs', value: 'Design/Motion e animacao' })
    expect(await ui.find({ key: 'skills' })).toBeDefined()

    await ui.press({ key: 'rodar' })
    await ui.press({ key: 'voltar' })
    expect(await ui.find({ key: 'subs' })).toBeDefined()

    await ui.unmount()
  }

  expect(asked).toEqual(['gsap-timeline', 'gsap-timeline', 'gsap-timeline'])
})

test('o contador nao escreve \"1 skills\"', async ($, on) => {
  seed(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  await ui.press({ key: 'tab-skills' })
  // Design tem uma skill so neste catalogo.
  await ui.select({ key: 'cats', value: 'Design' })
  await ui.select({ key: 'subs', value: 'Design/Motion e animacao' })
  await ui.press({ key: 'voltar' })

  expect(await ui.find({ type: 'Text', text: /1 skill nesta subcategoria/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /1 skills/ })).toBeUndefined()

  await ui.unmount()
})
