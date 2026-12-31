/** Onde o painel esta. */
export type View =
  | { kind: 'home' }
  | { kind: 'cat'; cat: string }
  | { kind: 'sub'; cat: string; sub: string }
  | { kind: 'plugins' }
  | { kind: 'plugincat'; cat: string }
  | { kind: 'plugin'; plugin: string }
  | { kind: 'favorites' }

/**
 * Nome -> topicos "Categoria/Subcategoria". Uma skill pode ter varios.
 * Os topicos sao texto livre: a tabela de regras propoe os seus, e o modelo
 * pode inventar outros. Nada aqui exige que batam com uma lista fechada.
 */
export type Tags = Record<string, string[]>

/** O que o modelo escreveu sobre um plugin. */
export type PluginNote = { topics: string[]; about: string }

export type PluginTags = Record<string, PluginNote>

/** Quantas vezes cada skill foi rodada pelo painel, e quando foi a ultima. */
export type Usage = Record<string, { n: number; last: number }>

declare module 'claude-code' {
  interface PluginState {
    'painel-skills': {
      view: Shaped<View>
      query: string
      isSearching: boolean
      chosen: string
      catalog: Shaped<Tags>
      plugins: Shaped<PluginTags>
      favorites: Shaped<string[]>
      isBusy: boolean
      note: string
      order: string
      usage: Shaped<Usage>
    }
  }
}
