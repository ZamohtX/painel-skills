/**
 * O catalogo como servidor MCP.
 *
 * E o unico jeito de "instalar como plugin" que Claude Code, Cursor, Codex,
 * OpenCode, VS Code e Windsurf entendem igual.
 *
 * Fala as tres superficies do protocolo, e nao so ferramentas, porque elas
 * aparecem em lugares diferentes da outra ferramenta:
 *
 *   tools      o agente chama sozinho quando acha que precisa
 *   prompts    a pessoa escolhe no menu de prompts/barra do cliente
 *   resources  o cliente anexa o arquivo ao contexto
 *
 * Com so tools, a skill existia mas ninguem via: era preciso saber perguntar
 * por ela. Uma skill por prompt e o que a faz aparecer na interface de quem
 * esta usando, que era o pedido desde o inicio.
 *
 * JSON-RPC 2.0 por linha, na entrada e na saida padrao. Sem dependencia: o
 * protocolo que importa aqui e pequeno, e uma dependencia a mais e uma
 * instalacao a mais para quem so queria listar skills.
 */

import { catalog, defaultRoots } from './find.mjs'
import { catsIn, subsIn, tag, untagged } from './catalog.mjs'
import { payload, pick } from './run.mjs'
import { bundleOf, readFileOf } from './files.mjs'
import { LABEL, ORDERS, isOrder, rank } from './order.mjs'
import { bump, load as loadUsage } from './usage.mjs'

const NOME = 'painel-skills'
const VERSAO = '0.5.0'
/** A versao que falamos; se o cliente pedir outra, respondemos a dele. */
const PROTOCOLO = '2024-11-05'

const TOOLS = [
  {
    name: 'skills_categories',
    description:
      'Lista as categorias e subcategorias das skills disponiveis, com quantas skills ' +
      'cada uma tem. Use para ver o que existe antes de buscar.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'skills_search',
    description:
      'Busca skills por nome ou descricao, ja ranqueadas. Devolve nome, descricao, ' +
      'plugin e topicos. Use para achar a skill certa para a tarefa em maos.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'o que procurar' },
        category: { type: 'string', description: 'limitar a uma categoria (opcional)' },
        limit: { type: 'number', description: 'quantas devolver, padrao 20' },
        order: {
          type: 'string',
          enum: ORDERS,
          description:
            'relevancia (padrao), uso (as mais usadas primeiro) ou alfabetica',
        },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'skills_get',
    description:
      'Carrega uma skill inteira pelo nome: as instrucoes dela e a lista dos arquivos ' +
      'que a acompanham. Use depois de achar a skill com skills_search. Para ler um ' +
      'desses arquivos, use skills_file.',
    inputSchema: {
      type: 'object',
      properties: { name: { type: 'string', description: 'o nome da skill' } },
      required: ['name'],
      additionalProperties: false,
    },
  },
  {
    name: 'skills_file',
    description:
      'Le um arquivo que acompanha uma skill (reference.md, examples/algo.md, ...). ' +
      'Muita skill manda ler um arquivo ao lado dela; use isto para pegar o conteudo ' +
      'sem depender de ter acesso ao disco. Os caminhos saem do skills_get.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'o nome da skill' },
        path: {
          type: 'string',
          description: 'o caminho do arquivo, relativo a pasta da skill',
        },
      },
      required: ['name', 'path'],
      additionalProperties: false,
    },
  },
]

/** O catalogo, carregado uma vez e reusado enquanto o servidor viver. */
let items = null
const load = () => {
  if (items === null) items = tag(catalog({ roots: defaultRoots() }).skills)

  return items
}

/**
 * Poe um catalogo no lugar do disco. So os testes chamam: sem isto, testar
 * prompts e resources dependeria das skills instaladas na maquina de quem roda,
 * e o teste passaria ou falharia conforme o computador.
 */
export const setCatalog = lista => {
  items = lista
}

const texto = s => ({ content: [{ type: 'text', text: s }] })

/** O resumo dos arquivos, para o agente saber o que da para pedir. */
const bundleLines = skill => {
  let b
  try {
    b = bundleOf(skill)
  } catch {
    return []
  }
  const outros = b.files.filter(f => f.path !== 'SKILL.md')
  if (outros.length === 0) return []

  return [
    '',
    `Arquivos desta skill (${outros.length}), leia com skills_file:`,
    ...outros.map(f => `  ${f.path}  (${f.bytes} bytes)${f.script ? '  [script]' : ''}`),
  ]
}

export const callTool = (name, args) => {
  const todas = load()

  if (name === 'skills_categories') {
    const linhas = catsIn(todas).map(c => {
      const subs = subsIn(todas, c.cat)
        .map(s => `    ${s.sub} (${s.count})`)
        .join('\n')

      return `${c.cat} (${c.count})\n${subs}`
    })
    const sobra = untagged(todas).length

    return texto(
      `${todas.length} skills\n\n${linhas.join('\n\n')}` +
        (sobra === 0 ? '' : `\n\nSem categoria: ${sobra}`),
    )
  }

  if (name === 'skills_search') {
    const q = typeof args?.query === 'string' ? args.query : ''
    const limit = typeof args?.limit === 'number' ? args.limit : 20
    const cat = typeof args?.category === 'string' ? args.category : ''
    const order = isOrder(args?.order) ? args.order : 'relevancia'

    const { counts } = loadUsage()
    let achadas = rank(todas, q, { order, counts })
    if (cat !== '') achadas = achadas.filter(s => s.topics.some(t => t.startsWith(`${cat}/`)))

    if (achadas.length === 0) return texto(`Nada casa com "${q}".`)

    const linhas = achadas.slice(0, limit).map(s =>
      [
        `## ${s.name}`,
        s.plugin === '' ? null : `plugin: ${s.plugin}`,
        s.topics.length === 0 ? null : `topicos: ${s.topics.join(', ')}`,
        s.description,
      ]
        .filter(l => l !== null)
        .join('\n'),
    )

    return texto(
      `${achadas.length} skills casam com "${q}"` +
        (achadas.length > limit ? ` (mostrando ${limit})` : '') +
        `, por ${LABEL[order]}\n\n${linhas.join('\n\n')}`,
    )
  }

  if (name === 'skills_get') {
    const nome = typeof args?.name === 'string' ? args.name : ''
    const achado = pick(todas, nome)
    if (achado.erro !== undefined) return texto(achado.erro)

    try {
      const corpo = payload(achado.skill)
      bump(achado.skill.name)

      return texto([corpo, ...bundleLines(achado.skill)].join('\n'))
    } catch {
      return texto(`nao consegui ler ${achado.skill.file}`)
    }
  }

  if (name === 'skills_file') {
    const nome = typeof args?.name === 'string' ? args.name : ''
    const rel = typeof args?.path === 'string' ? args.path : ''
    const achado = pick(todas, nome)
    if (achado.erro !== undefined) return texto(achado.erro)

    const r = readFileOf(achado.skill, rel)
    if (r.erro !== undefined) return texto(r.erro)

    return texto(`# ${achado.skill.name} / ${rel}\n\n${r.text}`)
  }

  return texto(`ferramenta desconhecida: ${name}`)
}

/* ------------------------------------------------------------- prompts */

/**
 * O nome do prompt no cliente. Nome de skill pode ter dois-pontos
 * ("anthropic-skills:docx"), que varios clientes recusam, entao vira traco.
 */
export const promptName = nome => nome.replace(/[^A-Za-z0-9_-]/g, '-')

const byPromptName = alvo => {
  const todas = load()

  return (
    todas.find(s => s.name === alvo) ?? todas.find(s => promptName(s.name) === alvo) ?? null
  )
}

export const listPrompts = () =>
  load().map(s => ({
    name: promptName(s.name),
    description: s.description === '' ? s.name : s.description.slice(0, 300),
  }))

/* ----------------------------------------------------------- resources */

export const uriOf = (nome, path = 'SKILL.md') =>
  `skill://${encodeURIComponent(nome)}/${path}`

/** Desmonta skill://<nome>/<caminho>. null quando nao e nossa. */
export const parseUri = uri => {
  if (typeof uri !== 'string' || !uri.startsWith('skill://')) return null
  const resto = uri.slice('skill://'.length)
  const corte = resto.indexOf('/')
  if (corte < 1) return null

  try {
    return { name: decodeURIComponent(resto.slice(0, corte)), path: resto.slice(corte + 1) }
  } catch {
    return null
  }
}

export const listResources = () =>
  load().map(s => ({
    uri: uriOf(s.name),
    name: s.name,
    description: s.description === '' ? s.name : s.description.slice(0, 300),
    mimeType: 'text/markdown',
  }))

/**
 * Listar todo arquivo de toda skill seriam milhares de entradas e uma varredura
 * de disco inteira a cada pedido. O molde diz ao cliente como montar a URI de
 * qualquer um deles sem a gente enumerar nada.
 */
const RESOURCE_TEMPLATES = [
  {
    uriTemplate: 'skill://{name}/{path}',
    name: 'arquivo de uma skill',
    description:
      'Qualquer arquivo da pasta de uma skill: skill://<nome>/SKILL.md, ' +
      'skill://<nome>/reference.md, e assim por diante.',
    mimeType: 'text/plain',
  },
]

export const readResource = uri => {
  const alvo = parseUri(uri)
  if (alvo === null) return { erro: `nao conheco a URI "${uri}"` }

  const skill = byPromptName(alvo.name)
  if (skill === null) return { erro: `nao achei skill "${alvo.name}"` }

  if (alvo.path === 'SKILL.md' || alvo.path === '') {
    try {
      return { text: payload(skill), mimeType: 'text/markdown' }
    } catch {
      return { erro: `nao consegui ler ${skill.file}` }
    }
  }

  const r = readFileOf(skill, alvo.path)
  if (r.erro !== undefined) return { erro: r.erro }

  return { text: r.text, mimeType: 'text/plain' }
}

/* --------------------------------------------------------------- JSON-RPC */

/** Responde uma mensagem JSON-RPC. null quando nada deve ser respondido. */
export const handle = msg => {
  const { id, method, params } = msg

  // Notificacao: sem id, sem resposta.
  if (id === undefined || id === null) return null

  const ok = result => ({ jsonrpc: '2.0', id, result })
  const erro = (code, message) => ({ jsonrpc: '2.0', id, error: { code, message } })

  if (method === 'initialize') {
    const pedida = params?.protocolVersion
    return ok({
      protocolVersion: typeof pedida === 'string' ? pedida : PROTOCOLO,
      capabilities: { tools: {}, prompts: {}, resources: {} },
      serverInfo: { name: NOME, version: VERSAO },
    })
  }

  if (method === 'tools/list') return ok({ tools: TOOLS })

  if (method === 'tools/call') {
    try {
      return ok(callTool(params?.name, params?.arguments ?? {}))
    } catch (cause) {
      return ok({ content: [{ type: 'text', text: `falhou: ${String(cause)}` }], isError: true })
    }
  }

  if (method === 'prompts/list') return ok({ prompts: listPrompts() })

  if (method === 'prompts/get') {
    const skill = byPromptName(params?.name)
    if (skill === null) return erro(-32602, `nao achei skill "${params?.name}"`)

    try {
      const corpo = payload(skill)
      bump(skill.name)

      return ok({
        description: skill.description === '' ? skill.name : skill.description,
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: [corpo, ...bundleLines(skill)].join('\n'),
            },
          },
        ],
      })
    } catch {
      return erro(-32603, `nao consegui ler ${skill.file}`)
    }
  }

  if (method === 'resources/list') return ok({ resources: listResources() })

  if (method === 'resources/templates/list') {
    return ok({ resourceTemplates: RESOURCE_TEMPLATES })
  }

  if (method === 'resources/read') {
    const uri = params?.uri
    const r = readResource(uri)
    if (r.erro !== undefined) return erro(-32602, r.erro)

    return ok({ contents: [{ uri, mimeType: r.mimeType, text: r.text }] })
  }

  if (method === 'ping') return ok({})

  return erro(-32601, `method not found: ${method}`)
}

export const serve = () => {
  let buffer = ''

  process.stdin.setEncoding('utf8')
  process.stdin.on('data', chunk => {
    buffer += chunk

    let corte = buffer.indexOf('\n')
    while (corte >= 0) {
      const linha = buffer.slice(0, corte).trim()
      buffer = buffer.slice(corte + 1)

      if (linha !== '') {
        let resposta = null
        try {
          resposta = handle(JSON.parse(linha))
        } catch {
          resposta = {
            jsonrpc: '2.0',
            id: null,
            error: { code: -32700, message: 'parse error' },
          }
        }
        if (resposta !== null) process.stdout.write(`${JSON.stringify(resposta)}\n`)
      }

      corte = buffer.indexOf('\n')
    }
  })

  process.stdin.on('end', () => process.exit(0))
}
