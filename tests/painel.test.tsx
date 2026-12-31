import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

type On = Parameters<TestBody>[1]

const PANE = {
  plugin: 'painel-skills',
  component: 'Pane',
  requestId: 'painel-skills',
  props: {
    title: 'Skills',
    isFocused: true,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 24 },
    view: {},
  },
} as const

const COMMANDS = [
  { name: 'react-expert', description: 'React', source: 'plugin', plugin: 'fullstack-dev-skills' },
  { name: 'nestjs-expert', description: 'NestJS', source: 'plugin', plugin: 'fullstack-dev-skills' },
  { name: 'r3f-best-practices', description: 'React Three Fiber', source: 'plugin', plugin: 'r3f' },
  { name: 'gsap-timeline', description: 'Timelines', source: 'plugin', plugin: 'gsap' },
  { name: 'instagram-skills:ig-caption-writer', description: 'Legendas', source: 'plugin', plugin: 'instagram-skills' },
  { name: 'zzz-coisa-nova', description: 'Algo que a tabela nao conhece', source: 'plugin', plugin: 'desconhecido' },
  { name: 'help', description: 'Ajuda', source: 'builtin' },
] as const

const engineFor = (on: On, store: Record<string, unknown> = {}) => {
  const kept: Record<string, unknown> = { ...store }
  on('command.register', () => ({ value: { command: 'painel-skills' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.list', () => ({ value: [...COMMANDS] }))
  on('store.get', (_, e) => ({ value: kept[e.key] }))
  on('store.set', (_, e) => {
    kept[e.key] = e.value

    return { value: undefined }
  })

  return kept
}

test('a home lista categorias com contagem, sem os embutidos', async ($, on) => {
  engineFor(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  const cats = await ui.find({ key: 'cats' })

  expect(cats?.props.options).toContainEqual({ value: 'Desenvolvimento', label: 'Desenvolvimento (2)' })
  expect(cats?.props.options).toContainEqual({ value: 'Design', label: 'Design (2)' })
  expect(cats?.props.options).toContainEqual({ value: 'Marketing', label: 'Marketing (1)' })
  // Sem topico nenhum, a skill nao vira categoria: entra na conta de nao classificadas.
  expect((cats?.props.options as { value: string }[]).map(o => o.value)).not.toContain('')
  expect(await ui.find({ type: 'Text', text: /1 skill ainda sem categoria/ })).toBeDefined()
  expect(await ui.find({ key: 'classificar' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /6 skills/ })).toBeDefined()

  await ui.unmount()
})

test('uma skill cai em mais de um topico quando faz sentido', async ($, on) => {
  engineFor(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  // r3f-best-practices e 3D e tambem front-end: aparece nas duas subcategorias.
  await ui.select({ key: 'cats', value: 'Design' })
  const subs = await ui.find({ key: 'subs' })
  expect(subs?.props.options).toContainEqual({ value: 'Design/Modelagem 3D', label: 'Modelagem 3D (1)' })
  expect(subs?.props.options).toContainEqual({ value: 'Design/Motion e animacao', label: 'Motion e animacao (1)' })

  await ui.select({ key: 'subs', value: 'Design/Modelagem 3D' })
  expect((await ui.find({ key: 'skills' }))?.props.options).toContainEqual({
    value: 'r3f-best-practices',
    label: 'r3f-best-practices',
  })

  await ui.unmount()
})

test('as subcategorias sao especificas dentro da categoria', async ($, on) => {
  engineFor(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  await ui.select({ key: 'cats', value: 'Desenvolvimento' })
  const subs = await ui.find({ key: 'subs' })
  expect(subs?.props.options).toContainEqual({ value: 'Desenvolvimento/Front-end', label: 'Front-end (1)' })
  // O plugin se chama fullstack-dev-skills, mas suas skills nao sao full-stack:
  // o topico so entra por nome proprio, nao pelo nome do plugin.
  expect((subs?.props.options as { value: string }[]).map(o => o.value)).not.toContain('Desenvolvimento/Full-stack')
  expect(subs?.props.options).toContainEqual({ value: 'Desenvolvimento/Back-end', label: 'Back-end (1)' })

  await ui.select({ key: 'subs', value: 'Desenvolvimento/Back-end' })
  const skills = await ui.find({ key: 'skills' })
  expect(skills?.props.options).toEqual([{ value: 'nestjs-expert', label: 'nestjs-expert' }])

  await ui.unmount()
})

test('Voltar sobe um nivel ate a home, pela mesma funcao do Backspace', async ($, on) => {
  engineFor(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  await ui.select({ key: 'cats', value: 'Desenvolvimento' })
  await ui.select({ key: 'subs', value: 'Desenvolvimento/Back-end' })
  expect(await ui.find({ key: 'skills' })).toBeDefined()

  await ui.press({ key: 'voltar' })
  expect(await ui.find({ key: 'subs' })).toBeDefined()

  await ui.press({ key: 'voltar' })
  expect(await ui.find({ key: 'cats' })).toBeDefined()
  // Na home nao ha para onde subir: o botao sai de cena.
  expect(await ui.find({ key: 'voltar' })).toBeUndefined()

  await ui.unmount()
})

test('favoritar grava no store e enche a aba de favoritas', async ($, on) => {
  const kept = engineFor(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  await ui.select({ key: 'cats', value: 'Desenvolvimento' })
  await ui.select({ key: 'subs', value: 'Desenvolvimento/Back-end' })
  await ui.press({ key: 'favoritar' })

  expect(kept['favorites']).toEqual(['nestjs-expert'])
  expect(await ui.find({ type: 'Text', text: /v Fav 1/ })).toBeDefined()

  await ui.press({ key: 'tab-fav' })
  // A aba ativa aparece entre colchetes, e a favorita leva um * na linha.
  expect(await ui.find({ type: 'Text', text: /\[v Fav 1\]/ })).toBeDefined()
  expect((await ui.find({ key: 'skills' }))?.props.options).toEqual([
    { value: 'nestjs-expert', label: '* nestjs-expert' },
  ])

  // E desfavoritar volta atras.
  await ui.press({ key: 'favoritar' })
  expect(kept['favorites']).toEqual([])

  await ui.unmount()
})

test('a favorita salva numa sessao anterior volta ao abrir', async ($, on) => {
  engineFor(on, { favorites: ['gsap-timeline'] })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /v Fav 1/ })).toBeDefined()

  await ui.unmount()
})

test('a aba de plugins tambem comeca por categoria, como as skills', async ($, on) => {
  engineFor(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  // Um plugin herda os topicos mais comuns das skills que ele fornece.
  await ui.press({ key: 'tab-plugins' })
  const cats = await ui.find({ key: 'plugins' })
  expect((cats?.props.options as { value: string }[]).map(o => o.value)).toContain('Desenvolvimento')

  await ui.select({ key: 'plugins', value: 'Desenvolvimento' })
  const mine = await ui.find({ key: 'plugincat' })
  expect(mine?.props.options).toContainEqual({
    value: 'fullstack-dev-skills',
    label: 'fullstack-dev-skills (2)',
  })

  await ui.select({ key: 'plugincat', value: 'fullstack-dev-skills' })
  expect((await ui.find({ key: 'skills' }))?.props.options).toEqual([
    { value: 'nestjs-expert', label: 'nestjs-expert' },
    { value: 'react-expert', label: 'react-expert' },
  ])

  // Voltar sobe para os plugins daquela categoria, nao para a raiz.
  await ui.press({ key: 'voltar' })
  expect(await ui.find({ key: 'plugins' })).toBeDefined()

  await ui.unmount()
})

test('o seletor escolhe e o botao Rodar dispara, sem tecla por skill', async ($, on) => {
  engineFor(on)
  const asked: string[] = []
  on('command.run', (_, e) => {
    asked.push(e.command)

    return { text: 'ok' }
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  await ui.select({ key: 'cats', value: 'Desenvolvimento' })
  await ui.select({ key: 'subs', value: 'Desenvolvimento/Front-end' })
  await ui.select({ key: 'skills', value: 'react-expert' })
  await ui.press({ key: 'rodar' })

  expect(asked).toEqual(['react-expert'])

  await ui.unmount()
})

test('a busca atravessa as categorias', async ($, on) => {
  engineFor(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  await ui.press({ key: 'buscar' })
  await ui.input({ key: 'busca', text: 'legendas' })
  expect((await ui.find({ key: 'skills' }))?.props.options).toEqual([
    { value: 'instagram-skills:ig-caption-writer', label: 'instagram-skills:ig-caption-writer' },
  ])

  await ui.unmount()
})
