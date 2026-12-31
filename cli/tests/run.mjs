#!/usr/bin/env node
/**
 * Os testes do navegador de linha de comando.
 *
 * Nao usam o kit do Claude Code de proposito: este lado tem que rodar em
 * qualquer node, sem o motor por perto. Entao: node:test, que ja vem junto.
 */

import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'

import { findSkills, frontmatter, loadCache, pluginOf, saveCache } from '../find.mjs'
import { catsIn, inCat, search, subsIn, tag, tree, untagged } from '../catalog.mjs'
import { TOPICS, guess } from '../topics.mjs'
import { gerar } from '../gen-topics.mjs'
import * as ordem from '../order.mjs'
import * as arquivos from '../files.mjs'
import * as uso from '../usage.mjs'

const here = dirname(fileURLToPath(import.meta.url))

/**
 * Nenhum teste encosta na contagem de verdade de quem esta rodando. Sem isto,
 * os testes de prompts/get e skills_get gravavam 'minha-skill' no historico da
 * maquina -- ja aconteceu uma vez, e e por isso que a variavel existe.
 * Vale para o cache do catalogo tambem.
 */
process.env.PAINEL_SKILLS_HOME = mkdtempSync(join(tmpdir(), 'ps-home-'))

/* ---------------------------------------------------- a regra nao diverge */

test('cli/topics.mjs esta em dia com hooks/topics.ts', () => {
  const ts = readFileSync(join(here, '..', '..', 'hooks', 'topics.ts'), 'utf8')
  const agora = gerar(ts)
  const emDisco = readFileSync(join(here, '..', 'topics.mjs'), 'utf8')

  assert.equal(
    agora,
    emDisco,
    'hooks/topics.ts mudou: rode `node cli/gen-topics.mjs` para regerar cli/topics.mjs',
  )
})

test('as regras do CLI classificam como as do plugin', () => {
  assert.ok(TOPICS.length >= 40)
  assert.deepEqual(guess('gsap', 'gsap-timeline'), ['Design/Motion e animacao'])
  assert.deepEqual(guess(null, 'nao-existe-isto-aqui'), [])
})

/* ----------------------------------------------------------- o frontmatter */

test('le name e description simples', () => {
  const m = frontmatter('---\nname: alfa\ndescription: faz alfa\n---\n# Alfa\n')
  assert.equal(m.name, 'alfa')
  assert.equal(m.description, 'faz alfa')
})

test('le bloco dobrado, que era lido como ">"', () => {
  const m = frontmatter('---\nname: beta\ndescription: >\n  primeira linha\n  segunda linha\n---\n')
  assert.equal(m.description, 'primeira linha segunda linha')
})

test('le bloco literal mantendo as quebras', () => {
  const m = frontmatter('---\nname: g\ndescription: |\n  um\n  dois\n---\n')
  assert.equal(m.description, 'um\ndois')
})

test('tira aspas e ignora o que nao for frontmatter', () => {
  assert.equal(frontmatter('---\nname: "com aspas"\n---\n').name, 'com aspas')
  assert.deepEqual(frontmatter('# so markdown\n'), {})
  assert.deepEqual(frontmatter('---\nsem fim\n'), {})
})

/* -------------------------------------------------- achar skills no disco */

const arvore = () => {
  const raiz = mkdtempSync(join(tmpdir(), 'painel-skills-teste-'))
  const skill = (dir, name, desc) => {
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'SKILL.md'), `---\nname: ${name}\ndescription: ${desc}\n---\n# ${name}\n`)
  }

  skill(join(raiz, 'loja', 'skills', 'react-expert'), 'react-expert', 'React')
  skill(join(raiz, 'loja', 'skills', 'gsap-timeline'), 'gsap-timeline', 'Timelines')
  skill(join(raiz, 'solta'), 'solta', 'Sem plugin acima')

  return raiz
}

test('acha as skills e descobre a que plugin pertencem', () => {
  const raiz = arvore()
  const got = findSkills([raiz])

  assert.equal(got.length, 3)
  assert.deepEqual(
    got.map(s => s.name),
    ['gsap-timeline', 'react-expert', 'solta'],
  )
  assert.equal(got.find(s => s.name === 'react-expert').plugin, 'loja')
})

test('segue link simbolico: e assim que quase toda skill e instalada', t => {
  const raiz = arvore()
  const alvo = join(raiz, 'loja', 'skills', 'react-expert')
  const links = mkdtempSync(join(tmpdir(), 'painel-skills-links-'))

  try {
    symlinkSync(alvo, join(links, 'react-expert'), 'junction')
  } catch {
    t.skip('sem permissao para criar link nesta maquina')

    return
  }

  // Era o bug: dirent.isDirectory() e falso para link, e tudo sumia.
  const got = findSkills([links])
  assert.equal(got.length, 1)
  assert.equal(got[0].name, 'react-expert')
})

test('nao entra em laco quando um link aponta para cima', t => {
  const raiz = arvore()

  try {
    symlinkSync(raiz, join(raiz, 'loja', 'volta'), 'junction')
  } catch {
    t.skip('sem permissao para criar link nesta maquina')

    return
  }

  const got = findSkills([raiz])
  assert.equal(got.length, 3)
})

test('uma skill com o mesmo nome em duas raizes aparece uma vez', () => {
  const a = arvore()
  const b = arvore()
  assert.equal(findSkills([a, b]).length, 3)
})

/* ------------------------------------------------------------ o catalogo */

const items = tag([
  { name: 'react-expert', description: 'React', plugin: 'loja', file: 'a' },
  { name: 'gsap-timeline', description: 'Timelines', plugin: 'gsap', file: 'b' },
  { name: 'zzz-nada', description: 'Nada casa', plugin: 'x', file: 'c' },
])

test('as categorias saem das regras, e o que nao casa fica de fora', () => {
  const cats = catsIn(items).map(c => c.cat)
  assert.ok(cats.includes('Desenvolvimento'))
  assert.ok(cats.includes('Design'))
  assert.equal(untagged(items).length, 1)
  assert.equal(untagged(items)[0].name, 'zzz-nada')
})

test('as subcategorias saem dos topicos presentes', () => {
  const subs = subsIn(items, 'Design').map(s => s.sub)
  assert.ok(subs.includes('Motion e animacao'))
})

test('a busca olha nome e descricao, e vazia nao devolve tudo', () => {
  assert.equal(search(items, 'timelines').length, 1)
  assert.equal(search(items, 'REACT').length, 1)
  assert.equal(search(items, '').length, 0)
})

test('a arvore do --json leva categoria, subcategoria e skill', () => {
  const t = tree(items)
  const design = t.find(c => c.category === 'Design')
  assert.ok(design)
  assert.ok(design.subcategories[0].skills.some(s => s.name === 'gsap-timeline'))
  assert.ok(design.subcategories[0].skills[0].file)
})

test('inCat so aceita a categoria inteira, nao um prefixo', () => {
  const um = { topics: ['Design/UI e UX'] }
  assert.equal(inCat(um, 'Design'), true)
  assert.equal(inCat(um, 'Des'), false)
})

/* ---------------------------------------------------------------- o cache */

test('o cache volta, e e ignorado quando as raizes mudam ou envelhece', () => {
  const dir = mkdtempSync(join(tmpdir(), 'painel-skills-cache-'))
  const path = join(dir, 'catalog.json')
  const skills = [{ name: 'a', description: '', plugin: 'p', file: 'f' }]
  const agora = Date.now()

  saveCache(['/raiz'], skills, agora, path)
  assert.deepEqual(loadCache(['/raiz'], agora, path), skills)
  assert.equal(loadCache(['/outra'], agora, path), null)
  assert.equal(loadCache(['/raiz'], agora + 25 * 60 * 60 * 1000, path), null)
})

test('cache corrompido nao derruba nada', () => {
  const dir = mkdtempSync(join(tmpdir(), 'painel-skills-ruim-'))
  const path = join(dir, 'catalog.json')
  writeFileSync(path, 'isto nao e json')
  assert.equal(loadCache(['/raiz'], Date.now(), path), null)
})

/* ------------------------------------------------------- o nome do plugin */

test('o plugin e a pasta acima de skills/, ou a primeira sob a raiz', () => {
  assert.equal(pluginOf('/r/loja/skills/alfa/SKILL.md', '/r'), 'loja')
  assert.equal(pluginOf('/r/solta/SKILL.md', '/r'), 'solta')
})

/* ------------------------------------------- entregar a skill a outra ferramenta */

test('o corpo sai sem o frontmatter', async () => {
  const { body } = await import('../run.mjs')
  assert.equal(body('---\nname: a\n---\n# Titulo\n\ntexto\n'), '# Titulo\n\ntexto')
  assert.equal(body('sem frontmatter\n'), 'sem frontmatter')
  assert.equal(body('---\nsem fim do bloco\n'), '---\nsem fim do bloco')
})

test('o que vai para a outra ferramenta leva o caminho da pasta', async () => {
  const { payload } = await import('../run.mjs')
  const raiz = mkdtempSync(join(tmpdir(), 'painel-skills-payload-'))
  const dir = join(raiz, 'alfa')
  mkdirSync(dir, { recursive: true })
  const file = join(dir, 'SKILL.md')
  writeFileSync(file, '---\nname: alfa\ndescription: faz alfa\n---\n# Alfa\n\nleia reference.md\n')

  const texto = payload({ name: 'alfa', description: 'faz alfa', plugin: 'p', file })

  assert.match(texto, /^# alfa/)
  assert.match(texto, /faz alfa/)
  // Sem o caminho, o agente da outra ferramenta nao acha os anexos da skill.
  assert.ok(texto.includes(dir))
  assert.match(texto, /leia reference\.md/)
})

test('o comando e partido respeitando aspas', async () => {
  const { tokenize } = await import('../run.mjs')
  assert.deepEqual(tokenize('codex exec'), ['codex', 'exec'])
  assert.deepEqual(tokenize('node -e "let a = 1"'), ['node', '-e', 'let a = 1'])
  assert.deepEqual(tokenize("sh -c 'echo oi'"), ['sh', '-c', 'echo oi'])
  assert.deepEqual(tokenize('  um   '), ['um'])
  assert.deepEqual(tokenize(''), [])
})

test('cada sistema tem o seu comando de copia', async () => {
  const { clipCommand } = await import('../run.mjs')
  assert.equal(clipCommand('win32').cmd, 'clip')
  assert.equal(clipCommand('darwin').cmd, 'pbcopy')
  assert.equal(clipCommand('linux').cmd, 'xclip')
})

test('escolher pelo nome: exato, parcial unico, ambiguo, inexistente', async () => {
  const { pick } = await import('../run.mjs')
  const items = [
    { name: 'gsap-core' },
    { name: 'gsap-timeline' },
    { name: 'react-expert' },
  ]

  assert.equal(pick(items, 'gsap-core').skill.name, 'gsap-core')
  assert.equal(pick(items, 'react').skill.name, 'react-expert')
  // Ambiguo avisa em vez de adivinhar errado.
  assert.match(pick(items, 'gsap').erro, /casa com 2/)
  assert.match(pick(items, 'nada').erro, /nao achei/)
})

test('pipeTo recusa comando vazio em vez de tentar rodar', async () => {
  const { pipeTo } = await import('../run.mjs')
  assert.equal(pipeTo('   ', 'texto').ok, false)
})

test('copiar com um comando que nao existe falha sem derrubar', async () => {
  const { copy } = await import('../run.mjs')
  const r = copy('texto', 'sistema-que-nao-existe')
  assert.equal(r.ok, false)
  assert.ok(typeof r.why === 'string')
})

/* -------------------------------------- instalar em cada ferramenta */

const instalar = await import('../install.mjs')
const CMD = { command: '/usr/bin/node', args: ['/pacote/cli/skills.mjs', 'mcp'] }

test('cada ferramenta recebe a forma que ela entende', () => {
  const padrao = instalar.withEntry({}, 'mcpServers', CMD)
  assert.deepEqual(padrao.mcpServers['painel-skills'], CMD)

  const vscode = instalar.withEntry({}, 'vscode', CMD)
  assert.equal(vscode.servers['painel-skills'].type, 'stdio')
  assert.equal(vscode.servers['painel-skills'].command, CMD.command)

  const opencode = instalar.withEntry({}, 'opencode', CMD)
  assert.deepEqual(opencode.mcp['painel-skills'].command, [CMD.command, ...CMD.args])
  assert.equal(opencode.mcp['painel-skills'].enabled, true)
})

test('nao pisa no que ja estava no arquivo', () => {
  const antes = {
    mcpServers: { outro: { command: 'x' } },
    umaChaveQualquer: { que: 'nao e nossa' },
  }
  const depois = instalar.withEntry(antes, 'mcpServers', CMD)

  assert.deepEqual(depois.umaChaveQualquer, antes.umaChaveQualquer)
  assert.deepEqual(depois.mcpServers.outro, { command: 'x' })
  assert.ok(depois.mcpServers['painel-skills'])
})

test('reconhece que ja esta instalado, em cada forma', () => {
  assert.equal(instalar.alreadyThere(instalar.withEntry({}, 'vscode', CMD), 'vscode'), true)
  assert.equal(instalar.alreadyThere(instalar.withEntry({}, 'opencode', CMD), 'opencode'), true)
  assert.equal(instalar.alreadyThere({}, 'mcpServers'), false)
})

test('o Codex sai em TOML, que nao e JSON', () => {
  const t = instalar.tomlEntry(CMD)
  assert.match(t, /^\[mcp_servers\.painel-skills\]/)
  assert.match(t, /command = "\/usr\/bin\/node"/)
  assert.match(t, /args = \["\/pacote\/cli\/skills\.mjs", "mcp"\]/)
})

const umHost = (file, shape) => ({ id: 't', label: 'Teste', marker: dirname(file), file, shape })

test('cria o arquivo quando nao existe, e acrescenta quando existe', () => {
  const dir = mkdtempSync(join(tmpdir(), 'painel-skills-inst-'))
  const file = join(dir, 'mcp.json')
  const host = umHost(file, 'mcpServers')

  const p1 = instalar.plan(host, CMD)
  assert.equal(p1.acao, 'criar')
  assert.equal(instalar.apply(p1).feito, true)

  const gravado = JSON.parse(readFileSync(file, 'utf8'))
  assert.deepEqual(gravado.mcpServers['painel-skills'], CMD)

  // De novo: reconhece e nao mexe.
  assert.equal(instalar.plan(host, CMD).acao, 'ja-esta')
})

test('guarda copia antes de gravar por cima', () => {
  const dir = mkdtempSync(join(tmpdir(), 'painel-skills-bak-'))
  const file = join(dir, 'mcp.json')
  writeFileSync(file, JSON.stringify({ mcpServers: { outro: { command: 'x' } } }))

  instalar.apply(instalar.plan(umHost(file, 'mcpServers'), CMD))

  const copia = JSON.parse(readFileSync(`${file}.bak`, 'utf8'))
  assert.deepEqual(copia.mcpServers, { outro: { command: 'x' } })
})

test('arquivo que nao e JSON valido nao e sobrescrito: ele mostra o trecho', () => {
  const dir = mkdtempSync(join(tmpdir(), 'painel-skills-ruim-'))
  const file = join(dir, 'mcp.json')
  writeFileSync(file, '{ isto nao fecha')

  const p = instalar.plan(umHost(file, 'mcpServers'), CMD)
  assert.equal(p.acao, 'nao-entendi')
  assert.ok(p.trecho.includes('painel-skills'))

  instalar.apply(p)
  // Intacto: perder a configuracao de alguem seria pior que nao instalar.
  assert.equal(readFileSync(file, 'utf8'), '{ isto nao fecha')
})

test('o TOML e acrescentado sem apagar o que ja havia', () => {
  const dir = mkdtempSync(join(tmpdir(), 'painel-skills-toml-'))
  const file = join(dir, 'config.toml')
  writeFileSync(file, 'model = "o3"\n')

  const host = umHost(file, 'toml')
  const p = instalar.plan(host, CMD)
  assert.equal(p.acao, 'anexar-toml')
  instalar.apply(p)

  const texto = readFileSync(file, 'utf8')
  assert.match(texto, /model = "o3"/)
  assert.match(texto, /\[mcp_servers\.painel-skills\]/)

  assert.equal(instalar.plan(host, CMD).acao, 'ja-esta')
})

test('a deteccao cobre as ferramentas conhecidas', () => {
  const ids = instalar.hosts().map(h => h.id)
  for (const esperado of ['claude-code', 'vscode', 'cursor', 'codex', 'opencode', 'windsurf']) {
    assert.ok(ids.includes(esperado), `faltou ${esperado}`)
  }
})

/* ------------------------------------------------------- o servidor MCP */

const mcp = await import('../mcp.mjs')

test('initialize devolve a versao de protocolo que o cliente pediu', () => {
  const r = mcp.handle({
    jsonrpc: '2.0', id: 1, method: 'initialize',
    params: { protocolVersion: '2025-06-18' },
  })
  assert.equal(r.result.protocolVersion, '2025-06-18')
  assert.equal(r.result.serverInfo.name, 'painel-skills')
  assert.ok(r.result.capabilities.tools)
  // Sem anunciar, o cliente nem pergunta por prompt nem por resource.
  assert.ok(r.result.capabilities.prompts)
  assert.ok(r.result.capabilities.resources)
})

test('tools/list traz as quatro ferramentas com schema', () => {
  const r = mcp.handle({ jsonrpc: '2.0', id: 2, method: 'tools/list' })
  const nomes = r.result.tools.map(t => t.name)
  assert.deepEqual(nomes, ['skills_categories', 'skills_search', 'skills_get', 'skills_file'])
  for (const t of r.result.tools) assert.equal(t.inputSchema.type, 'object')
})

test('uma notificacao nao recebe resposta', () => {
  assert.equal(mcp.handle({ jsonrpc: '2.0', method: 'notifications/initialized' }), null)
})

test('metodo desconhecido vira erro JSON-RPC, nao queda', () => {
  const r = mcp.handle({ jsonrpc: '2.0', id: 3, method: 'nao/existe' })
  assert.equal(r.error.code, -32601)
})

/* --------------------------------------------------------------- a ordem */

const comoSkill = (name, description = '', plugin = '') => ({ name, description, plugin })

test('a pontuacao poe nome exato na frente, e descricao atras de tudo', () => {
  const exato = ordem.score(comoSkill('test'), 'test')
  const comeco = ordem.score(comoSkill('test-runner'), 'test')
  const palavra = ordem.score(comoSkill('unit test runner'), 'test')
  const meio = ordem.score(comoSkill('fastest'), 'test')
  const desc = ordem.score(comoSkill('outra', 'roda um test'), 'test')

  assert.ok(exato > comeco, 'exato tem que vencer comeco')
  assert.ok(comeco > palavra, 'comeco tem que vencer palavra solta')
  assert.ok(palavra > meio, 'palavra inteira tem que vencer substring')
  assert.ok(meio > desc, 'nome tem que vencer descricao')
  assert.equal(ordem.score(comoSkill('nada', 'nada'), 'test'), 0)
  assert.equal(ordem.score(comoSkill('test'), '   '), 0)
})

test('a busca ranqueada devolve o alvo obvio primeiro', () => {
  const lista = [
    comoSkill('testing-handbook-generator', 'gera um handbook'),
    comoSkill('fastest-path'),
    comoSkill('test', 'roda os testes'),
    comoSkill('test-master', 'escreve testes'),
  ]
  const r = ordem.rank(lista, 'test').map(s => s.name)

  assert.equal(r[0], 'test')
  assert.ok(r.includes('test-master'))
  // Nao casa em lugar nenhum relevante some, em vez de ficar no fim.
  assert.equal(ordem.rank(lista, 'coisa-que-nao-existe').length, 0)
})

test('"mais usadas" obedece a contagem, e o empate cai no alfabeto', () => {
  const lista = [comoSkill('aaa'), comoSkill('bbb'), comoSkill('ccc'), comoSkill('ddd')]
  const counts = {
    ccc: { n: 9, last: 100 },
    bbb: { n: 2, last: 500 },
    ddd: { n: 2, last: 900 },
  }
  const r = ordem.sortBy(lista, 'uso', { counts }).map(s => s.name)

  // ccc mais usada; bbb e ddd empatam em 2, desempata pela mais recente; aaa nunca.
  assert.deepEqual(r, ['ccc', 'ddd', 'bbb', 'aaa'])
})

test('alfabetica ignora uso e busca', () => {
  const lista = [comoSkill('zeta'), comoSkill('alfa'), comoSkill('meio')]
  const counts = { zeta: { n: 99, last: 1 } }
  const r = ordem.sortBy(lista, 'alfabetica', { counts, query: 'zeta' }).map(s => s.name)

  assert.deepEqual(r, ['alfa', 'meio', 'zeta'])
})

test('relevancia sem busca nenhuma nao embaralha: devolve como veio', () => {
  const lista = [comoSkill('zeta'), comoSkill('alfa'), comoSkill('meio')]
  const r = ordem.sortBy(lista, 'relevancia', {}).map(s => s.name)

  assert.deepEqual(r, ['zeta', 'alfa', 'meio'])
})

test('a roda das ordens volta ao inicio, e lixo vira a primeira', () => {
  assert.deepEqual(ordem.ORDERS, ['relevancia', 'uso', 'alfabetica'])
  assert.equal(ordem.nextOrder('relevancia'), 'uso')
  assert.equal(ordem.nextOrder('uso'), 'alfabetica')
  assert.equal(ordem.nextOrder('alfabetica'), 'relevancia')
  assert.equal(ordem.nextOrder('coisa-errada'), 'relevancia')
  assert.ok(ordem.isOrder('uso'))
  assert.ok(!ordem.isOrder('popularidade'))
})

/* ------------------------------------------------- os arquivos da skill */

/** Uma skill de mentira no disco, com arquivos ao lado. */
const skillFalsa = () => {
  const base = mkdtempSync(join(tmpdir(), 'ps-files-'))
  const dir = join(base, 'minha-skill')
  mkdirSync(join(dir, 'examples'), { recursive: true })
  writeFileSync(join(dir, 'SKILL.md'), '---\nname: minha-skill\ndescription: uma skill\n---\n\ncorpo')
  writeFileSync(join(dir, 'reference.md'), 'a referencia inteira')
  writeFileSync(join(dir, 'examples', 'um.md'), 'exemplo um')
  writeFileSync(join(dir, 'roda.sh'), 'echo oi')
  writeFileSync(join(dir, 'icone.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]))
  writeFileSync(join(base, 'segredo.txt'), 'isto esta fora da skill')

  return { base, dir, skill: { name: 'minha-skill', file: join(dir, 'SKILL.md') } }
}

test('o caminho nunca escapa da pasta da skill', () => {
  const { base, dir } = skillFalsa()

  assert.ok(arquivos.under(dir, 'reference.md'))
  assert.ok(arquivos.under(dir, 'examples/um.md'))

  // Os jeitos de sair: subir, caminho absoluto de unix e de windows.
  assert.equal(arquivos.under(dir, '../segredo.txt'), null)
  assert.equal(arquivos.under(dir, 'examples/../../segredo.txt'), null)
  assert.equal(arquivos.under(dir, '/etc/passwd'), null)
  assert.equal(arquivos.under(dir, 'C:/Windows/win.ini'), null)
  assert.equal(arquivos.under(dir, ''), null)
  assert.equal(arquivos.under(dir, '..'), null)
  assert.ok(base)
})

test('link simbolico que aponta para fora tambem e recusado', () => {
  const { base, dir } = skillFalsa()
  let deu = true
  try {
    symlinkSync(join(base, 'segredo.txt'), join(dir, 'atalho.txt'))
  } catch {
    // Windows sem permissao para link: o resto do teste nao se aplica.
    deu = false
  }
  if (!deu) return

  // resolve() nao ve link nenhum; so realpath pega este.
  assert.equal(arquivos.under(dir, 'atalho.txt'), null)
})

test('o pacote da skill lista arquivo, tamanho e script', () => {
  const { skill } = skillFalsa()
  const b = arquivos.bundleOf(skill)
  const nomes = b.files.map(f => f.path)

  assert.ok(nomes.includes('SKILL.md'))
  assert.ok(nomes.includes('reference.md'))
  assert.ok(nomes.includes('examples/um.md'), 'tem que descer nas subpastas')
  assert.deepEqual(b.scripts, ['roda.sh'])
  assert.ok(b.bytes > 0)
  assert.ok(b.files.every(f => typeof f.bytes === 'number'))
})

test('ler um arquivo da skill: o que da, e o que nao da', () => {
  const { skill } = skillFalsa()

  assert.equal(arquivos.readFileOf(skill, 'reference.md').text, 'a referencia inteira')
  assert.equal(arquivos.readFileOf(skill, 'examples/um.md').text, 'exemplo um')

  assert.match(arquivos.readFileOf(skill, '../segredo.txt').erro, /fora da pasta/)
  assert.match(arquivos.readFileOf(skill, 'nao-existe.md').erro, /nao tem/)
  assert.match(arquivos.readFileOf(skill, 'icone.png').erro, /binario/)
  assert.match(arquivos.readFileOf(skill, 'examples').erro, /pasta/)
})

/* ------------------------------------------------------ a contagem de uso */

test('contar uso soma, guarda a data e sobrevive ao arquivo quebrado', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ps-uso-'))
  const path = join(dir, 'usage.json')

  assert.deepEqual(uso.load(path), { counts: {}, order: '' })

  uso.bump('alfa', 1000, path)
  uso.bump('alfa', 2000, path)
  uso.bump('beta', 3000, path)

  const depois = uso.load(path)
  assert.equal(depois.counts.alfa.n, 2)
  assert.equal(depois.counts.alfa.last, 2000)
  assert.equal(depois.counts.beta.n, 1)

  // A ordem escolhida fica junto, sem apagar as contagens.
  uso.saveOrder('uso', path)
  assert.equal(uso.savedOrder(path), 'uso')
  assert.equal(uso.load(path).counts.alfa.n, 2)

  writeFileSync(path, 'isto nao e json')
  assert.deepEqual(uso.load(path), { counts: {}, order: '' })
})

/* -------------------------------------------- prompts e resources do MCP */

const CATALOGO_FALSO = [
  {
    name: 'minha-skill',
    description: 'uma skill de teste',
    plugin: 'meu-plugin',
    topics: ['Design/UI e UX'],
    file: '',
  },
  {
    name: 'anthropic-skills:docx',
    description: 'mexe com docx',
    plugin: 'anthropic-skills',
    topics: [],
    file: '',
  },
]

test('o nome do prompt perde o que cliente nenhum aceita', () => {
  assert.equal(mcp.promptName('minha-skill'), 'minha-skill')
  assert.equal(mcp.promptName('anthropic-skills:docx'), 'anthropic-skills-docx')
  assert.equal(mcp.promptName('com espaco'), 'com-espaco')
})

test('a URI de um recurso vai e volta inteira', () => {
  assert.equal(mcp.uriOf('minha-skill'), 'skill://minha-skill/SKILL.md')
  assert.deepEqual(mcp.parseUri('skill://minha-skill/reference.md'), {
    name: 'minha-skill',
    path: 'reference.md',
  })
  // Nome com dois-pontos precisa de escape para a URI continuar valida.
  const ida = mcp.uriOf('anthropic-skills:docx', 'examples/um.md')
  assert.deepEqual(mcp.parseUri(ida), {
    name: 'anthropic-skills:docx',
    path: 'examples/um.md',
  })
  assert.equal(mcp.parseUri('http://exemplo.com'), null)
  assert.equal(mcp.parseUri('skill://sem-barra'), null)
})

test('cada skill vira um prompt e um resource', () => {
  mcp.setCatalog(CATALOGO_FALSO)

  const prompts = mcp.handle({ jsonrpc: '2.0', id: 10, method: 'prompts/list' }).result.prompts
  assert.equal(prompts.length, 2)
  assert.deepEqual(
    prompts.map(p => p.name),
    ['minha-skill', 'anthropic-skills-docx'],
  )
  assert.equal(prompts[0].description, 'uma skill de teste')

  const res = mcp.handle({ jsonrpc: '2.0', id: 11, method: 'resources/list' }).result.resources
  assert.deepEqual(res.map(r => r.uri), [
    'skill://minha-skill/SKILL.md',
    'skill://anthropic-skills%3Adocx/SKILL.md',
  ])

  // O molde existe para o cliente montar a URI de qualquer arquivo anexo sem
  // a gente enumerar milhares deles.
  const t = mcp.handle({ jsonrpc: '2.0', id: 12, method: 'resources/templates/list' })
  assert.equal(t.result.resourceTemplates[0].uriTemplate, 'skill://{name}/{path}')

  mcp.setCatalog(null)
})

test('prompts/get e resources/read trazem a skill de verdade', () => {
  const { skill } = skillFalsa()
  mcp.setCatalog([
    { ...skill, description: 'uma skill', plugin: 'meu-plugin', topics: [] },
  ])

  const g = mcp.handle({
    jsonrpc: '2.0', id: 13, method: 'prompts/get', params: { name: 'minha-skill' },
  })
  const texto = g.result.messages[0].content.text
  assert.match(texto, /# minha-skill/)
  assert.match(texto, /corpo/)
  // O prompt tem que dizer que existem arquivos ao lado, senao ninguem pede.
  assert.match(texto, /reference\.md/)

  const r = mcp.handle({
    jsonrpc: '2.0', id: 14, method: 'resources/read',
    params: { uri: 'skill://minha-skill/reference.md' },
  })
  assert.equal(r.result.contents[0].text, 'a referencia inteira')

  const ruim = mcp.handle({
    jsonrpc: '2.0', id: 15, method: 'resources/read',
    params: { uri: 'skill://minha-skill/../segredo.txt' },
  })
  assert.equal(ruim.error.code, -32602)

  const naoTem = mcp.handle({
    jsonrpc: '2.0', id: 16, method: 'prompts/get', params: { name: 'nao-existe' },
  })
  assert.equal(naoTem.error.code, -32602)

  mcp.setCatalog(null)
})

test('skills_file entrega o anexo, e recusa o que esta fora', () => {
  const { skill } = skillFalsa()
  mcp.setCatalog([{ ...skill, description: 'uma skill', plugin: '', topics: [] }])

  const ok = mcp.callTool('skills_file', { name: 'minha-skill', path: 'examples/um.md' })
  assert.match(ok.content[0].text, /exemplo um/)

  const fora = mcp.callTool('skills_file', { name: 'minha-skill', path: '../segredo.txt' })
  assert.match(fora.content[0].text, /fora da pasta/)
  assert.doesNotMatch(fora.content[0].text, /isto esta fora/)

  mcp.setCatalog(null)
})

/* ------------------------------------------------------- o que vai no pacote */

/**
 * Este teste existe porque o erro ja aconteceu: ao partir a ordenacao em
 * modulos novos, package.json continuou listando so os antigos. `npm test`
 * passava (roda da pasta do projeto, onde tudo existe) e o pacote publicado
 * quebrava no primeiro import. Entao: toda dependencia alcancavel a partir do
 * executavel tem que estar na lista de "files".
 */
test('tudo que o executavel importa esta em package.json "files"', () => {
  const raiz = join(here, '..', '..')
  const pkg = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8'))
  const listados = new Set(pkg.files)

  const vistos = new Set()
  const faltando = []

  const ver = rel => {
    if (vistos.has(rel)) return
    vistos.add(rel)

    if (!listados.has(rel)) faltando.push(rel)

    const texto = readFileSync(join(raiz, rel), 'utf8')
    const pasta = dirname(rel)
    // So o especificador de modulo: `from './x.mjs'` e `import './x.mjs'`.
    // Casar qualquer aspas depois de `export` pegava string solta no meio do
    // codigo -- a primeira versao deste teste leu '.claude' de um join().
    const specs = [
      ...texto.matchAll(/\bfrom\s*['"](\.[^'"]+)['"]/g),
      ...texto.matchAll(/\bimport\s*\(?\s*['"](\.[^'"]+)['"]/g),
    ]
    for (const m of specs) {
      const destino = join(pasta, m[1]).split('\\').join('/')
      ver(destino)
    }
  }

  ver('cli/skills.mjs')

  assert.deepEqual(
    faltando,
    [],
    `estes arquivos sao importados mas nao vao no pacote: ${faltando.join(', ')}`,
  )
  // O .d.mts nao e importado por ninguem em tempo de execucao, mas sem ele o
  // TypeScript de quem instalar nao enxerga os tipos de order.mjs.
  assert.ok(listados.has('cli/order.d.mts'))
})
