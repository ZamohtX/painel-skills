/**
 * A ordenacao do painel: o mesmo arquivo que o navegador de linha de comando usa.
 *
 * E um reexport de proposito. As regras de categoria precisaram de um gerador
 * (cli/gen-topics.mjs) porque as duas copias saiam de sincronia; aqui da para
 * evitar o problema inteiro, porque cli/order.mjs nao importa nada e nao toca em
 * disco -- entao o motor consegue carregar ele direto, e existe uma implementacao
 * so. As contagens de uso chegam como dado: no terminal vem de cli/usage.mjs, e
 * aqui vem do $.store.
 */

export {
  LABEL,
  ORDERS,
  countOf,
  isOrder,
  lastOf,
  nextOrder,
  rank,
  score,
  sortBy,
} from '../cli/order.mjs'

export type { Counts, Order, Sortable } from '../cli/order.mjs'
