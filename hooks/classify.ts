/**
 * O classificador livre.
 *
 * O modelo recebe as categorias que ja existem, reaproveita as que servem e
 * cria topicos novos so para o que elas nao cobrem. Nao ha lista fechada: o
 * schema pede texto, nao um enum.
 */

export type ToClassify = { name: string; about: string }

export type Classified = { name: string; topics: string[]; about: string }

export const SYSTEM =
  'Voce organiza um catalogo de skills e plugins de uma ferramenta de desenvolvimento. ' +
  'Responda apenas o JSON pedido, sem comentario, em portugues do Brasil sem acento.'

export const promptFor = (items: readonly ToClassify[], existing: readonly string[]) =>
  [
    'Categorias que ja existem neste catalogo:',
    existing.length === 0 ? '(nenhuma ainda)' : existing.map(c => `- ${c}`).join('\n'),
    '',
    'Para cada item abaixo, escreva de 1 a 3 topicos no formato "Categoria/Subcategoria".',
    'Reaproveite uma categoria acima sempre que ela couber, escrita exatamente igual.',
    'Crie uma categoria nova apenas para o que as de cima nao cobrem.',
    'A subcategoria deve ser especifica: descreva com precisao o que o item faz.',
    'Escreva tambem "about": uma frase curta dizendo o que o item faz.',
    '',
    items.map(i => `- ${i.name}: ${i.about}`).join('\n'),
  ].join('\n')

export const SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          topics: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 3 },
          about: { type: 'string' },
        },
        required: ['name', 'topics', 'about'],
        additionalProperties: false,
      },
    },
  },
  required: ['items'],
  additionalProperties: false,
} as const

/**
 * So aceita o que o modelo devolveu sobre itens que foram perguntados, e so
 * topicos com as duas camadas. Um modelo criativo nao suja o catalogo.
 */
export const accept = (text: string, asked: readonly ToClassify[]): Classified[] => {
  const known = new Set(asked.map(i => i.name))
  const parsed = JSON.parse(text) as { items?: unknown }
  if (!Array.isArray(parsed.items)) return []

  const out: Classified[] = []
  for (const raw of parsed.items) {
    if (typeof raw !== 'object' || raw === null) continue
    const item = raw as { name?: unknown; topics?: unknown; about?: unknown }
    if (typeof item.name !== 'string' || !known.has(item.name)) continue
    if (!Array.isArray(item.topics)) continue

    const topics = item.topics
      .filter((t): t is string => typeof t === 'string')
      .map(t => t.trim())
      // Precisa das duas camadas, e de texto dos dois lados da barra.
      .filter(t => /^[^/]+\/[^/]+$/.test(t))
      .slice(0, 3)

    if (topics.length === 0) continue
    out.push({
      name: item.name,
      topics,
      about: typeof item.about === 'string' ? item.about.trim() : '',
    })
  }

  return out
}
