/**
 * A decisao de cada tecla, isolada do motor para poder ser testada: o kit de
 * teste nao dispara ui.key num Pane (so num Client), entao a tabela vive aqui
 * e o hook so a executa.
 */

export type KeyAction =
  | { do: 'pass' }
  | { do: 'home' }
  | { do: 'plugins' }
  | { do: 'favorites' }
  | { do: 'search-open' }
  | { do: 'search-close' }
  | { do: 'back' }
  | { do: 'run' }
  | { do: 'favorite' }
  | { do: 'order' }

export type KeyWhen = {
  key: string
  ctrl?: boolean
  meta?: boolean
  /** A busca esta aberta. */
  isSearching: boolean
  /** O campo de busca tem texto. */
  hasQuery: boolean
  /** Ha um nivel acima deste. */
  canGoBack: boolean
  /** A tela lista skills, entao rodar e favoritar fazem sentido. */
  hasSkill: boolean
}

export const decideKey = (w: KeyWhen): KeyAction => {
  if (w.ctrl === true || w.meta === true) return { do: 'pass' }

  if (w.isSearching) {
    // Com o campo vazio, Backspace fecha a busca; com texto, apaga letra.
    if (w.key === 'backspace' && !w.hasQuery) return { do: 'search-close' }

    return { do: 'pass' }
  }

  switch (w.key) {
    case 's':
      return { do: 'home' }
    case 'p':
      return { do: 'plugins' }
    case 'v':
      return { do: 'favorites' }
    case '/':
      return { do: 'search-open' }
    case 'b':
    case 'backspace':
      return w.canGoBack ? { do: 'back' } : { do: 'pass' }
    case 'r':
      return w.hasSkill ? { do: 'run' } : { do: 'pass' }
    case 'f':
      return w.hasSkill ? { do: 'favorite' } : { do: 'pass' }
    case 'o':
      return { do: 'order' }
    default:
      return { do: 'pass' }
  }
}
