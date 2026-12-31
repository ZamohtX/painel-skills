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
 * Tres skills do mesmo plugin, para cairem todas na mesma subcategoria e a
 * tela listar as tres juntas -- so assim da para conferir a ordem delas.
 * O plugin e "gsap" porque e o que a regra de Design/Motion e animacao casa.
 */
const COMMANDS = [
  { name: 'zeta-gsap', description: 'a ultima no alfabeto', source: 'plugin', plugin: 'gsap' },
  { name: 'alfa-gsap', description: 'a primeira no alfabeto', source: 'plugin', plugin: 'gsap' },
  { name: 'meio-gsap', description: 'a do meio', source: 'plugin', plugin: 'gsap' },
] as const

const SUB = 'Design/Motion e animacao'

const seed = (on: On, guardado: Record<string, unknown> = {}) => {
  const store: Record<string, unknown> = { ...guardado }
  on('command.register', () => ({ value: { command: 'painel-skills' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.list', () => ({ value: [...COMMANDS] }))
  on('command.run', () => ({ text: 'ok' }))
  on('store.get', (_, e) => ({ value: store[e.key] }))
  on('store.set', (_, e) => {
    store[e.key] = e.value

    return { value: undefined }
  })

  return store
}

/** Desce ate a lista de skills. O estado e da sessao, nao da montagem. */
const ateAsSkills = async (ui: { press: Function; select: Function }) => {
  await ui.press({ key: 'tab-skills' })
  await ui.select({ key: 'cats', value: 'Design' })
  await ui.select({ key: 'subs', value: SUB })
}

test('o botao de ordem existe em toda superficie, e diz qual e a ordem', async ($, on) => {
  seed(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  for (const surface of ['terminal', 'vscode', 'desktop', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    await ateAsSkills(ui)

    const botao = await ui.find({ key: 'ordem' })
    // Fora do terminal nao chega ui.key: sem este botao a ordem ficaria presa.
    expect(botao).toBeDefined()
    expect(botao?.props.label).toBe('o Ordem: relevancia')

    await ui.unmount()
  }
})

test('apertar o botao gira as tres ordens e volta ao inicio', async ($, on) => {
  const store = seed(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'vscode' })
  await ateAsSkills(ui)

  const rotulo = async () => (await ui.find({ key: 'ordem' }))?.props.label

  expect(await rotulo()).toBe('o Ordem: relevancia')
  await ui.press({ key: 'ordem' })
  expect(await rotulo()).toBe('o Ordem: mais usadas')
  await ui.press({ key: 'ordem' })
  expect(await rotulo()).toBe('o Ordem: A-Z')
  // Sao tres, nao duas: a roda tem que fechar.
  await ui.press({ key: 'ordem' })
  expect(await rotulo()).toBe('o Ordem: relevancia')

  // A escolha fica guardada entre sessoes, como as favoritas.
  expect(store.order).toBe('relevancia')

  await ui.unmount()
})

test('rodar uma skill conta como uso, e "mais usadas" sobe ela', async ($, on) => {
  const store = seed(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'vscode' })
  await ateAsSkills(ui)

  const nomes = async () => {
    const sel = await ui.find({ key: 'skills' })

    return ((sel?.props.options ?? []) as { value: string }[]).map(o => o.value)
  }

  // Ninguem usou nada ainda, entao "mais usadas" desempata pelo alfabeto.
  await ui.press({ key: 'ordem' })
  expect(await nomes()).toEqual(['alfa-gsap', 'meio-gsap', 'zeta-gsap'])

  // Escolhe a ultima do alfabeto e roda duas vezes.
  await ui.select({ key: 'skills', value: 'zeta-gsap' })
  await ui.press({ key: 'rodar' })
  await ui.press({ key: 'rodar' })

  const contagem = store.usage as Record<string, { n: number }> | undefined
  expect(contagem?.['zeta-gsap']?.n).toBe(2)

  // Agora ela vem na frente, apesar do alfabeto.
  expect((await nomes())[0]).toBe('zeta-gsap')

  await ui.unmount()
})

test('a ordem guardada volta na sessao seguinte', async ($, on) => {
  seed(on, { order: 'alfabetica', usage: { 'zeta-gsap': { n: 5, last: 1 } } })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'vscode' })
  await ateAsSkills(ui)

  expect((await ui.find({ key: 'ordem' }))?.props.label).toBe('o Ordem: A-Z')
  // A-Z ignora as cinco rodadas da zeta.
  const sel = await ui.find({ key: 'skills' })
  const nomes = ((sel?.props.options ?? []) as { value: string }[]).map(o => o.value)
  expect(nomes).toEqual(['alfa-gsap', 'meio-gsap', 'zeta-gsap'])

  await ui.unmount()
})
