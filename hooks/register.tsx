import { atom, read, update } from 'claude-code'
import type { CommandInfo, EngineInterface, RenderChildren, Register } from 'claude-code'

import type { PluginTags, Tags, Usage, View } from '../types'
import { SCHEMA, SYSTEM, accept, promptFor } from './classify'
import type { ToClassify } from './classify'
import { decideKey } from './keys'
import { paged } from './paging'
import { LABEL, isOrder, nextOrder, rank, sortBy } from './order'
import { catsIn, inCat, subsIn } from './taxonomy'
import { TOPICS, colorOf } from './topics'

/** "1 skill", "2 skills": o contador aparece em texto que a pessoa le. */
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const PANE = 'painel-skills'

/* ------------------------------------------------------------------ estado */

const view = atom({ plugin: 'painel-skills', key: 'view' } as const, { kind: 'home' } as View, {
  shape: 'view-3',
})
const query = atom({ plugin: 'painel-skills', key: 'query' } as const, '')
const isSearching = atom({ plugin: 'painel-skills', key: 'isSearching' } as const, false)
const chosen = atom({ plugin: 'painel-skills', key: 'chosen' } as const, '')
const catalog = atom({ plugin: 'painel-skills', key: 'catalog' } as const, {} as Tags, {
  shape: 'catalog-3',
})
const plugins = atom({ plugin: 'painel-skills', key: 'plugins' } as const, {} as PluginTags, {
  shape: 'plugins-1',
})
const favorites = atom({ plugin: 'painel-skills', key: 'favorites' } as const, [] as string[], {
  shape: 'fav-1',
})
const isBusy = atom({ plugin: 'painel-skills', key: 'isBusy' } as const, false)
const order = atom({ plugin: 'painel-skills', key: 'order' } as const, 'relevancia')
const usage = atom({ plugin: 'painel-skills', key: 'usage' } as const, {} as Usage, {
  shape: 'usage-1',
})
const note = atom({ plugin: 'painel-skills', key: 'note' } as const, '')

/* ------------------------------------------------------------------- dados */

type Entry = CommandInfo & { topics: string[] }

type Plug = { name: string; count: number; topics: string[]; about: string }

/** As regras que casam. Uma skill cai em quantos topicos fizerem sentido. */
const guess = (c: CommandInfo): string[] => {
  const hay = `${c.plugin ?? ''}:${c.name}`.toLowerCase()

  return TOPICS.filter(topic => topic.test.test(hay)).map(topic => `${topic.cat}/${topic.sub}`)
}

const entriesOf = async ($: EngineInterface): Promise<Entry[]> => {
  const all: CommandInfo[] = await $.command.list()
  const saved = await read($, catalog)

  return all
    .filter(c => c.source !== 'builtin' && c.name !== 'painel-skills')
    .map<Entry>(c => ({ ...c, topics: saved[c.name] ?? guess(c) }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Os plugins, categorizados como as skills.
 *
 * Sem o modelo, um plugin herda os topicos mais comuns entre as skills que ele
 * fornece: e de graca, instantaneo, e diz mesmo do que o plugin trata. O que o
 * modelo escreveu substitui esse palpite.
 */
const plugsOf = (list: readonly Entry[], told: PluginTags): Plug[] => {
  const byName = new Map<string, Entry[]>()
  for (const c of list) {
    const key = c.plugin ?? 'sem plugin'
    const now = byName.get(key)
    if (now === undefined) byName.set(key, [c])
    else now.push(c)
  }

  return [...byName.entries()]
    .map<Plug>(([name, skills]) => {
      const note = told[name]
      if (note !== undefined) {
        return { name, count: skills.length, topics: note.topics, about: note.about }
      }

      const counts = new Map<string, number>()
      for (const skill of skills) {
        for (const topic of new Set(skill.topics)) {
          counts.set(topic, (counts.get(topic) ?? 0) + 1)
        }
      }
      const topics = [...counts.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 3)
        .map(([topic]) => topic)

      return { name, count: skills.length, topics, about: '' }
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

/** Um nivel acima; null na home, onde nao ha para onde subir. */
export const stepBack = (w: View): View | null =>
  w.kind === 'sub'
    ? { kind: 'cat', cat: w.cat }
    : w.kind === 'plugin'
      ? { kind: 'plugins' }
      : w.kind === 'plugincat'
        ? { kind: 'plugins' }
        : w.kind === 'cat' || w.kind === 'plugins' || w.kind === 'favorites'
          ? { kind: 'home' }
          : null

/**
 * As skills da tela, ja na ordem pedida, ou null onde a tela lista categorias
 * ou plugins.
 *
 * A busca passa por rank, que pontua: nome exato na frente, depois comeco do
 * nome, depois palavra inteira, e so no fim descricao. Antes era substring
 * crua, e procurar "test" trazia primeiro quem so tinha "test" no meio de uma
 * frase. A ordem escolhida pela pessoa vale por cima disso.
 */
const itemsOf = (
  list: Entry[],
  w: View,
  q: string,
  favs: string[],
  how: string,
  counts: Usage,
): Entry[] | null => {
  const put = (items: Entry[]) => sortBy(items, how, { counts })

  if (q !== '') return rank(list, q, { order: how, counts })
  if (w.kind === 'favorites') return put(list.filter(c => favs.includes(c.name)))
  if (w.kind === 'plugin') return put(list.filter(c => (c.plugin ?? 'sem plugin') === w.plugin))
  if (w.kind === 'sub') return put(list.filter(c => c.topics.includes(`${w.cat}/${w.sub}`)))
  if (w.kind === 'cat') {
    // Com subcategorias, a tela lista elas; sem, lista as skills direto.
    return subsIn(list, w.cat).length > 0 ? null : put(list.filter(c => inCat(c, w.cat)))
  }

  return null
}

/* ----------------------------------------------------------------- espelho */

/**
 * O hook de ui.key tem 50 ms para responder, "$ calls included", ou o motor
 * solta a tecla adiante. Ler o estado pelo $ (e pior, listar os comandos) nao
 * cabe nesse orcamento, entao o desenho deixa aqui o que a tecla precisa saber.
 * Seguro porque estes valores so mudam por hooks deste mesmo modulo.
 */
let snap: { view: View; isSearching: boolean; hasQuery: boolean; currentName: string } = {
  view: { kind: 'home' },
  isSearching: false,
  hasQuery: false,
  currentName: '',
}

/* ------------------------------------------------------------------- acoes */

/**
 * Rodar conta como uso; abrir a tela da skill nao. Contar navegacao faria a
 * ordem "mais usadas" virar "mais passeadas", que nao ajuda ninguem.
 */
const runSkill = async ($: EngineInterface, name: string) => {
  await update($, note, () => `rodando /${name}`)

  const now = await read($, usage)
  const antes = now[name]
  const after: Usage = {
    ...now,
    [name]: { n: (antes?.n ?? 0) + 1, last: Date.now() },
  }
  await $.store.set('usage', after)
  await update($, usage, () => after)

  await $.command.run({ command: name })
}

const cycleOrder = async ($: EngineInterface) => {
  const after = nextOrder(await read($, order))
  await $.store.set('order', after)
  await update($, order, () => after)
  await update($, note, () => `ordem: ${LABEL[after]}`)
}

const toggleFav = async ($: EngineInterface, name: string) => {
  const now = await read($, favorites)
  const after = now.includes(name) ? now.filter(n => n !== name) : [...now, name]
  await $.store.set('favorites', after)
  await update($, favorites, () => after)
  await update($, note, () =>
    now.includes(name) ? `/${name} saiu dos favoritos` : `/${name} favoritada`,
  )
}

/* -------------------------------------------------------------------- hooks */

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'painel-skills',
      description: 'Abre o painel de skills agrupadas por categoria',
      aliases: ['sk'],
    })

    const keptSkills = ((await $.store.get('byModel')) ?? {}) as Tags
    const keptPlugins = ((await $.store.get('pluginTags')) ?? {}) as PluginTags
    const keptFavs = ((await $.store.get('favorites')) ?? []) as string[]
    const keptUsage = ((await $.store.get('usage')) ?? {}) as Usage
    const keptOrder = await $.store.get('order')
    await update($, catalog, () => keptSkills)
    await update($, plugins, () => keptPlugins)
    await update($, favorites, () => keptFavs)
    await update($, usage, () => keptUsage)
    await update($, order, () => (isOrder(keptOrder) ? keptOrder : 'relevancia'))

    return next(e)
  })

  on('command.run', { command: 'painel-skills' }, async $ => {
    await update($, view, () => ({ kind: 'home' }) as View)
    await update($, query, () => '')
    await update($, isSearching, () => false)

    const opened = await $.ui
      .open({ id: PANE, title: 'Skills', focus: true, rows: 20, columns: 60 })
      .then(() => true, () => false)

    if (!opened) return { text: 'Nao consegui abrir o painel de skills.' }

    return { text: 'Painel de skills aberto.' }
  })

  on('ui.key', { component: 'Pane', requestId: PANE }, ($, e, next) => {
    const act = decideKey({
      key: e.key,
      ctrl: e.ctrl,
      meta: e.meta,
      isSearching: snap.isSearching,
      hasQuery: snap.hasQuery,
      canGoBack: stepBack(snap.view) !== null,
      hasSkill: snap.currentName !== '',
    })

    if (act.do === 'pass') return next(e)

    void (async () => {
      switch (act.do) {
        case 'home':
          return update($, view, () => ({ kind: 'home' }) as View)
        case 'plugins':
          return update($, view, () => ({ kind: 'plugins' }) as View)
        case 'favorites':
          return update($, view, () => ({ kind: 'favorites' }) as View)
        case 'search-open':
          return update($, isSearching, () => true)
        case 'search-close':
          return update($, isSearching, () => false)
        case 'back': {
          const back = stepBack(snap.view)
          if (back !== null) await update($, view, () => back)

          return
        }
        case 'run':
          return runSkill($, snap.currentName)
        case 'favorite':
          return toggleFav($, snap.currentName)
        case 'order':
          return cycleOrder($)
        default:
          return
      }
    })()

    return {}
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Input, Select } = $.ui.resolve(e)

    const list = await entriesOf($)
    const told = await read($, plugins)
    const w = await read($, view)
    const q = (await read($, query)).trim().toLowerCase()
    const searching = await read($, isSearching)
    const favs = await read($, favorites)
    const pick = await read($, chosen)
    const busy = await read($, isBusy)
    const message = await read($, note)
    const how = await read($, order)
    const counts = await read($, usage)

    const go = (next: View) => update($, view, () => next)
    const pickTo = (value: string) => update($, chosen, () => value)
    const back = stepBack(w)
    const tab: 'skills' | 'plugins' | 'favorites' =
      w.kind === 'plugins' || w.kind === 'plugin' || w.kind === 'plugincat'
        ? 'plugins'
        : w.kind === 'favorites'
          ? 'favorites'
          : 'skills'

    /**
     * Fora do terminal a arvore vira UI de aplicativo, ja emoldurada e em fonte
     * proporcional. O que e certo num e errado no outro: colchetes em volta da
     * aba, linha em branco fazendo as vezes de espaco, letra de atalho no
     * rotulo, e o rodape empurrado para baixo por height 100%.
     */
    const isApp = e.surface !== 'terminal'

    const line = (text: string, props: Record<string, unknown> = {}) =>
      isApp ? (
        <Text wrap="wrap" maxLines={2} {...props}>
          {text}
        </Text>
      ) : (
        <Text wrap="truncate-end" maxLines={1} {...props}>
          {text}
        </Text>
      )

    /** No terminal, uma linha em branco separa blocos. No app, o gap do Box. */
    const gap = () =>
      isApp ? undefined : (
        <Text wrap="truncate-end" maxLines={1}>
          {' '}
        </Text>
      )

    /** A aba: botao de verdade no app, marcador de tecla no terminal. */
    const tabButton = (key: string, letter: string, label: string, active: boolean) =>
      isApp ? (
        <Button
          key={key}
          label={label}
          variant={active ? 'primary' : 'secondary'}
          onPress={() => go(key === 'tab-plugins' ? { kind: 'plugins' } : key === 'tab-fav' ? { kind: 'favorites' } : { kind: 'home' })}
        />
      ) : (
        <Button
          key={key}
          plain
          onPress={() => go(key === 'tab-plugins' ? { kind: 'plugins' } : key === 'tab-fav' ? { kind: 'favorites' } : { kind: 'home' })}
        >
          <Text
            wrap="truncate-end"
            maxLines={1}
            color={active ? (key === 'tab-fav' ? 'yellow' : 'cyan') : undefined}
            bold={active}
            dimColor={!active}
          >
            {active ? `[${letter} ${label}]` : ` ${letter} ${label} `}
          </Text>
        </Button>
      )

    const frame = (parts: {
      crumb: string
      color: string
      heading: string
      detail?: string
      meta?: string
      hint?: string
      paging?: { page: number; pages: number; prev?: string; next?: string }
      control: RenderChildren
      actions?: RenderChildren
      empty?: string
    }) => {
      const body = (
        <Box flexDirection="column" {...(isApp ? {} : { flexGrow: 1, flexShrink: 1 })}>
          {line(parts.crumb, { color: parts.color, bold: true })}
          {gap()}

          {parts.empty === undefined ? (
            <Box flexDirection="column">
              {line(parts.heading, { bold: true, color: parts.color })}
              {parts.detail !== undefined && parts.detail !== '' && (
                <Text wrap="wrap" maxLines={4} dimColor>
                  {parts.detail}
                </Text>
              )}
              {parts.meta !== undefined && parts.meta !== '' && (
                <Box flexDirection="column">
                  {gap()}
                  {line(parts.meta, { dimColor: true })}
                </Box>
              )}
            </Box>
          ) : (
            line(parts.empty, { dimColor: true })
          )}
        </Box>
      )

      const controls = (
        <Box flexDirection="column" {...(isApp ? { gap: 'sm' } : { flexShrink: 0 })}>
          {/* Atalho de teclado so existe no terminal: ui.key nao e levantado fora dele. */}
          {!isApp && parts.hint !== undefined && line(parts.hint, { color: 'cyan', dimColor: true })}

          {parts.paging !== undefined && parts.paging.pages > 1 && (
            <Box gap="sm">
              {line(`pagina ${parts.paging.page + 1}/${parts.paging.pages}`, { dimColor: true })}
              {parts.paging.prev !== undefined &&
                (isApp ? (
                  <Button key="pag-ant" label="Anterior" onPress={() => pickTo(parts.paging?.prev ?? '')} />
                ) : (
                  <Button key="pag-ant" plain onPress={() => pickTo(parts.paging?.prev ?? '')}>
                    <Text wrap="truncate-end" maxLines={1} color="cyan">
                      {', anterior'}
                    </Text>
                  </Button>
                ))}
              {parts.paging.next !== undefined &&
                (isApp ? (
                  <Button key="pag-prox" label="Proxima" onPress={() => pickTo(parts.paging?.next ?? '')} />
                ) : (
                  <Button key="pag-prox" plain onPress={() => pickTo(parts.paging?.next ?? '')}>
                    <Text wrap="truncate-end" maxLines={1} color="cyan">
                      {'. proxima'}
                    </Text>
                  </Button>
                ))}
            </Box>
          )}

          {parts.control}
          {gap()}

          {parts.actions !== undefined && (
            <Box flexDirection="column">
              <Box gap="sm">{parts.actions}</Box>
              {gap()}
            </Box>
          )}

          {searching ? (
            <Input
              key="busca"
              label="buscar"
              placeholder={isApp ? 'buscar por nome ou descricao' : 'digite e Enter; backspace vazio fecha'}
              value={q}
              autoFocus
              submitLabel="buscar"
              onInput={value => update($, query, () => value)}
              onSubmit={value => update($, query, () => value)}
            />
          ) : isApp ? (
            <Box gap="sm">
              <Button key="buscar" label="Buscar" onPress={() => update($, isSearching, () => true)} />
            </Box>
          ) : (
            <Box gap="sm">
              <Button key="buscar" plain onPress={() => update($, isSearching, () => true)}>
                <Text wrap="truncate-end" maxLines={1} color="cyan">
                  / buscar
                </Text>
              </Button>
              {snap.currentName !== '' && (
                <Text wrap="truncate-end" maxLines={1} dimColor>
                  r rodar
                </Text>
              )}
              {snap.currentName !== '' && (
                <Text wrap="truncate-end" maxLines={1} dimColor>
                  f favoritar
                </Text>
              )}
            </Box>
          )}

          <Box gap="sm">
            {tabButton('tab-skills', 's', 'Skills', tab === 'skills')}
            {tabButton('tab-plugins', 'p', 'Plugins', tab === 'plugins')}
            {tabButton('tab-fav', 'v', `Fav ${favs.length}`, tab === 'favorites')}
            {back !== null &&
              (isApp ? (
                <Button
                  key="voltar"
                  label="Voltar"
                  onPress={() => {
                    if (back !== null) void go(back)
                  }}
                />
              ) : (
                <Button
                  key="voltar"
                  plain
                  onPress={() => {
                    if (back !== null) void go(back)
                  }}
                >
                  <Text wrap="truncate-end" maxLines={1} dimColor>
                    {' b Voltar '}
                  </Text>
                </Button>
              ))}
          </Box>

          {message !== '' && line(message, { color: 'green' })}
        </Box>
      )

      return isApp ? (
        <Box flexDirection="column" gap="sm">
          {body}
          {controls}
        </Box>
      ) : (
        <Box flexDirection="column" height="100%">
          {body}
          {controls}
        </Box>
      )
    }

    const items = itemsOf(list, w, q, favs, how, counts)
    const plugList = plugsOf(list, told)

    snap = {
      view: w,
      isSearching: searching,
      hasQuery: q !== '',
      currentName: (items?.find(c => c.name === pick) ?? items?.[0])?.name ?? '',
    }

    /* ------------------------------------------------ uma lista de skills */

    if (items !== null) {
      const crumb =
        q !== ''
          ? `Busca "${q}"`
          : w.kind === 'favorites'
            ? 'Favoritas'
            : w.kind === 'plugin'
              ? w.plugin
              : w.kind === 'sub'
                ? `${w.cat} / ${w.sub}`
                : w.kind === 'cat'
                  ? w.cat
                  : 'Skills'
      const color =
        q !== ''
          ? 'cyan'
          : w.kind === 'favorites'
            ? 'yellow'
            : w.kind === 'plugin'
              ? 'blue'
              : w.kind === 'sub' || w.kind === 'cat'
                ? colorOf(w.cat)
                : 'cyan'
      const here = items.find(c => c.name === pick) ?? items[0]

      if (here === undefined) {
        return frame({
          crumb,
          color,
          heading: '',
          control: undefined,
          empty:
            w.kind === 'favorites'
              ? 'Nenhuma favorita ainda. Abra uma skill e aperte f.'
              : 'Nenhuma skill aqui.',
        })
      }

      const pag = paged(
        items.map(c => ({
          value: c.name,
          label: `${favs.includes(c.name) ? '* ' : ''}${c.name}`,
        })),
        here.name,
      )

      return frame({
        crumb: `${crumb}  ${items.length}`,
        color,
        heading: `${favs.includes(here.name) ? '* ' : ''}${here.name}`,
        detail: here.description,
        meta: [here.plugin, here.topics.join('   ')].filter(x => x !== undefined && x !== '').join('   |   '),
        hint: `setas escolhem a skill; r roda, f favorita, o ordena (${LABEL[how] ?? how})`,
        paging: pag,
        control: (
          <Select
            key="skills"
            label="Skill"
            value={here.name}
            options={pag.slice}
            onSelect={pickTo}
          />
        ),
        actions: (
          <>
            <Button
              key="rodar"
              variant="primary"
              label="r Rodar"
              onPress={() => runSkill($, here.name)}
            />
            <Button
              key="favoritar"
              label={favs.includes(here.name) ? 'f Desfavoritar' : 'f Favoritar'}
              onPress={() => toggleFav($, here.name)}
            />
            {/* Fora do terminal nao chega ui.key: sem botao, a ordem so da para
                trocar no terminal, e a pessoa na IDE fica sem. */}
            <Button
              key="ordem"
              label={`o Ordem: ${LABEL[how] ?? how}`}
              onPress={() => cycleOrder($)}
            />
          </>
        ),
      })
    }

    /* --------------------------------------- os plugins de uma categoria */

    if (w.kind === 'plugincat') {
      const mine = plugList.filter(p => inCat(p, w.cat))
      const here = mine.find(p => p.name === pick) ?? mine[0]

      if (here === undefined) {
        return frame({
          crumb: w.cat,
          color: colorOf(w.cat),
          heading: '',
          control: undefined,
          empty: 'Nenhum plugin nesta categoria.',
        })
      }

      const pag = paged(
        mine.map(p => ({ value: p.name, label: `${p.name} (${p.count})` })),
        here.name,
      )

      return frame({
        crumb: `${w.cat}  ${plural(mine.length, 'plugin', 'plugins')}`,
        color: colorOf(w.cat),
        heading: here.name,
        detail: here.about === '' ? `${plural(here.count, 'skill', 'skills')} neste plugin.` : here.about,
        meta: here.topics.join('   '),
        hint: 'setas escolhem, Enter abre as skills do plugin',
        paging: pag,
        control: (
          <Select
            key="plugincat"
            label="Plugin"
            value={here.name}
            options={pag.slice}
            onSelect={value => go({ kind: 'plugin', plugin: value })}
          />
        ),
      })
    }

    /* ------------------------------------- as categorias dos plugins */

    if (w.kind === 'plugins') {
      const groups = catsIn(plugList)
      const loose = plugList.filter(p => p.topics.length === 0).length
      const here = groups.find(g => g.cat === pick) ?? groups[0]

      if (here === undefined) {
        return frame({
          crumb: 'Plugins',
          color: 'blue',
          heading: '',
          control: undefined,
          empty: 'Nenhum plugin com categoria ainda.',
        })
      }

      const pag = paged(
        groups.map(g => ({ value: g.cat, label: `${g.cat} (${g.count})` })),
        here.cat,
      )

      return frame({
        crumb: `${plural(plugList.length, 'plugin', 'plugins')}  ${plural(groups.length, 'categoria', 'categorias')}`,
        color: 'blue',
        heading: here.cat,
        detail: `${plural(here.count, 'plugin', 'plugins')} nesta categoria.`,
        meta:
          loose === 0 ? 's skills   v favoritas' : `${plural(loose, 'plugin', 'plugins')} ainda sem categoria`,
        hint: 'setas escolhem, Enter abre a categoria',
        paging: pag,
        control: (
          <Select
            key="plugins"
            label="Categoria"
            value={here.cat}
            options={pag.slice}
            onSelect={value => go({ kind: 'plugincat', cat: value })}
          />
        ),
        actions:
          loose === 0 ? undefined : (
            <Button
              key="classificar-plugins"
              label={busy ? 'classificando...' : `Classificar ${plural(loose, 'plugin', 'plugins')}`}
              onPress={() =>
                classify(
                  $,
                  plugList
                    .filter(p => p.topics.length === 0)
                    .map(p => ({ name: p.name, about: `plugin com ${p.count} skills` })),
                  list,
                  plugList,
                  'pluginTags',
                )
              }
            />
          ),
      })
    }

    /* ------------------------------- as subcategorias de uma categoria */

    if (w.kind === 'cat') {
      const subs = subsIn(list, w.cat)
      const here = subs.find(s => s.topic === pick) ?? subs[0]

      if (here === undefined) {
        return frame({
          crumb: w.cat,
          color: colorOf(w.cat),
          heading: '',
          control: undefined,
          empty: 'Vazio.',
        })
      }

      const pag = paged(
        subs.map(s => ({ value: s.topic, label: `${s.sub} (${s.count})` })),
        here.topic,
      )

      return frame({
        crumb: `${w.cat}  ${plural(subs.length, 'subcategoria', 'subcategorias')}`,
        color: colorOf(w.cat),
        heading: here.sub,
        detail: `${plural(here.count, 'skill', 'skills')} nesta subcategoria.`,
        meta: 'uma skill pode aparecer em mais de uma',
        hint: 'setas escolhem, Enter abre a subcategoria',
        paging: pag,
        control: (
          <Select
            key="subs"
            label="Subcategoria"
            value={here.topic}
            options={pag.slice}
            onSelect={value => go({ kind: 'sub', cat: w.cat, sub: value.slice(value.indexOf('/') + 1) })}
          />
        ),
      })
    }

    /* ---------------------------------- a home: categorias das skills */

    const groups = catsIn(list)
    const loose = list.filter(c => c.topics.length === 0)
    const here = groups.find(g => g.cat === pick) ?? groups[0]

    if (here === undefined) {
      return frame({
        crumb: 'Skills',
        color: 'cyan',
        heading: '',
        control: undefined,
        empty: 'Nenhuma skill.',
      })
    }

    const pag = paged(
      groups.map(g => ({ value: g.cat, label: `${g.cat} (${g.count})` })),
      here.cat,
    )

    return frame({
      crumb: `${plural(list.length, 'skill', 'skills')}  ${plural(groups.length, 'categoria', 'categorias')}`,
      color: 'cyan',
      heading: here.cat,
      detail: `${plural(here.count, 'skill', 'skills')} nesta categoria.`,
      meta: loose.length === 0 ? 'p plugins   v favoritas' : `${plural(loose.length, 'skill', 'skills')} ainda sem categoria`,
      hint: 'setas escolhem, Enter abre a categoria',
      paging: pag,
      control: (
        <Select
          key="cats"
          label="Categoria"
          value={here.cat}
          options={pag.slice}
          onSelect={value => go({ kind: 'cat', cat: value })}
        />
      ),
      actions:
        loose.length === 0 ? undefined : (
          <Button
            key="classificar"
            label={busy ? 'classificando...' : `Classificar ${plural(loose.length, 'skill', 'skills')}`}
            onPress={() =>
              classify(
                $,
                loose.map(c => ({ name: c.name, about: c.description })),
                list,
                plugList,
                'byModel',
              )
            }
          />
        ),
    })
  })

  on('ui.render', { component: 'CommandRow' }, async ($, e, next) => {
    if (e.props.source === 'builtin') return next(e)

    const saved = await read($, catalog)
    const topics = saved[e.props.name] ?? guess(e.props)
    const first = topics[0]
    if (first === undefined) return next(e)

    const { Box, Text } = $.ui.resolve(e)

    return (
      <Box>
        <Text color={colorOf(first.slice(0, first.indexOf('/')))}>/{e.props.name}</Text>
      </Box>
    )
  })
}

/* ------------------------------------------------- o classificador livre */

/**
 * Pergunta ao modelo, uma chamada so, e guarda no store: nao refaz.
 * O modelo ve as categorias que ja existem (das skills e dos plugins) para
 * reaproveitar o que serve e criar so o que falta.
 */
const classify = async (
  $: EngineInterface,
  asked: ToClassify[],
  skills: readonly Entry[],
  plugList: readonly Plug[],
  where: 'byModel' | 'pluginTags',
) => {
  if (asked.length === 0) return

  await update($, isBusy, () => true)
  await update($, note, () => `perguntando ao modelo sobre ${plural(asked.length, 'item', 'itens')}...`)

  try {
    const existing = [...new Set([...catsIn(skills), ...catsIn(plugList)].map(c => c.cat))].sort()

    const answer = await $.model.complete({
      model: 'haiku',
      system: SYSTEM,
      prompt: promptFor(asked, existing),
      maxTokens: 8000,
      schema: SCHEMA,
    })

    if (!answer.isAnswered) {
      await update($, note, () => `o modelo nao respondeu: ${answer.reason}`)

      return
    }

    const got = accept(answer.text, asked)
    if (got.length === 0) {
      await update($, note, () => 'o modelo nao devolveu topico aproveitavel')

      return
    }

    if (where === 'byModel') {
      const fresh: Tags = {}
      for (const item of got) fresh[item.name] = item.topics
      const merged = { ...(await read($, catalog)), ...fresh }
      await $.store.set('byModel', merged)
      await update($, catalog, () => merged)
    } else {
      const fresh: PluginTags = {}
      for (const item of got) fresh[item.name] = { topics: item.topics, about: item.about }
      const merged = { ...(await read($, plugins)), ...fresh }
      await $.store.set('pluginTags', merged)
      await update($, plugins, () => merged)
    }

    await update($, note, () => `${plural(got.length, 'classificada', 'classificadas')}`)
  } catch (cause) {
    await update($, note, () => `falhou: ${String(cause)}`)
  } finally {
    await update($, isBusy, () => false)
  }
}
