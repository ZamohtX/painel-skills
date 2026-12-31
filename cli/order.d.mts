/**
 * Os tipos de cli/order.mjs, para o plugin poder importar o mesmo arquivo.
 *
 * O navegador de linha de comando e JavaScript puro (roda em qualquer node); o
 * plugin e TypeScript (roda no motor do Claude Code). Com este .d.ts a regra de
 * ordenacao mora num arquivo so, em vez de uma copia de cada lado que sai de
 * sincronia sem ninguem perceber -- que foi o que obrigou cli/gen-topics.mjs a
 * existir para as regras de categoria.
 */

export type Order = 'relevancia' | 'uso' | 'alfabetica'

/** O que a ordenacao precisa saber de uma skill. */
export type Sortable = {
  readonly name: string
  readonly description?: string | undefined
  readonly plugin?: string | undefined
}

/** Quantas vezes cada nome foi usado, e quando foi a ultima. */
export type Counts = Record<string, { n?: number; last?: number } | undefined>

export declare const ORDERS: readonly Order[]
export declare const LABEL: Readonly<Record<string, string>>
export declare const nextOrder: (atual: string) => Order
export declare const isOrder: (o: unknown) => o is Order
export declare const countOf: (counts: Counts, name: string) => number
export declare const lastOf: (counts: Counts, name: string) => number
export declare const score: (skill: Sortable, q: string) => number
export declare const sortBy: <T extends Sortable>(
  items: readonly T[],
  order: string,
  opts?: { query?: string; counts?: Counts },
) => T[]
export declare const rank: <T extends Sortable>(
  items: readonly T[],
  query: string,
  opts?: { order?: string; counts?: Counts },
) => T[]
