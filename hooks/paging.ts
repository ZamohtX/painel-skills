/**
 * O Select do motor aceita de 1 a 64 opcoes; passar disso faz ele recusar a
 * arvore inteira, e o pane fica em branco. Entao a lista vai em paginas.
 *
 * A pagina sai do item em foco, e nao de um estado proprio: assim o `value` do
 * Select esta sempre entre as opcoes desenhadas, que e o que ele exige.
 */

export const PAGE = 60

export type Option = { value: string; label: string }

export type Paged = {
  /** As opcoes desta pagina: nunca mais que PAGE. */
  slice: Option[]
  page: number
  pages: number
  /** O valor para onde ir, ou undefined quando nao ha pagina daquele lado. */
  prev?: string
  next?: string
}

export const paged = (options: readonly Option[], value: string): Paged => {
  const pages = Math.max(1, Math.ceil(options.length / PAGE))
  const at = options.findIndex(o => o.value === value)
  const page = Math.min(Math.max(0, Math.floor((at < 0 ? 0 : at) / PAGE)), pages - 1)
  const from = page * PAGE

  return {
    slice: options.slice(from, from + PAGE),
    page,
    pages,
    prev: page > 0 ? options[from - PAGE]?.value : undefined,
    next: page < pages - 1 ? options[from + PAGE]?.value : undefined,
  }
}
