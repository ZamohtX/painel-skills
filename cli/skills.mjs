#!/usr/bin/env node
/**
 * painel-skills: navega as skills por categoria, em qualquer terminal.
 *
 * O painel do Claude Code roda dentro do motor dele. Este navegador nao roda
 * dentro de nada: le as skills do disco pela convencao SKILL.md e usa as mesmas
 * regras de classificacao. Serve em Cursor, Codex, OpenCode, VS Code ou num
 * terminal pelado -- e, com --json, serve para um agente de qualquer ferramenta
 * consumir o catalogo ja categorizado.
 */

import { catalog, defaultRoots } from './find.mjs'
import { catsIn, subsIn, tag, tree, untagged } from './catalog.mjs'
import { LABEL, isOrder, nextOrder, rank, sortBy } from './order.mjs'
import { bump, load as loadUsage, saveOrder, savedOrder } from './usage.mjs'
import { fileURLToPath } from 'node:url'

import * as instalarModulo from './install.mjs'
import { copy, payload, pick, pipeTo } from './run.mjs'
import { colorOf } from './topics.mjs'

/* ------------------------------------------------------------------- cores */

const CODES = {
  blue: 34, green: 32, red: 31, magenta: 35, cyan: 36,
  yellow: 33, white: 37, gray: 90,
}
const useColor = process.stdout.isTTY === true && process.env.NO_COLOR === undefined
const paint = (text, name) =>
  useColor ? `\u001b[${CODES[name] ?? 37}m${text}\u001b[0m` : text
const dim = text => (useColor ? `\u001b[2m${text}\u001b[0m` : text)
const bold = text => (useColor ? `\u001b[1m${text}\u001b[0m` : text)

/* ----------------------------------------------------------------- argumentos */

const parseArgs = argv => {
  const out = {
    dirs: [], refresh: false, json: false, list: false, help: false,
    query: '', run: '', copy: false, exec: '', mcp: false,
    install: false, yes: false, host: '', order: '',
  }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--dir' || a === '-d') {
      const next = argv[i + 1]
      if (next !== undefined) out.dirs.push(next)
      i += 1
    } else if (a === '--order' || a === '-o') {
      const next = argv[i + 1]
      if (next !== undefined) out.order = next
      i += 1
    } else if (a === '--refresh') out.refresh = true
    else if (a === '--json') out.json = true
    else if (a === '--list' || a === '-l') out.list = true
    else if (a === '--copy' || a === '-c') out.copy = true
    else if (a === '--exec' || a === '-x') {
      const next = argv[i + 1]
      if (next !== undefined) out.exec = next
      i += 1
    } else if (a === 'mcp' && out.query === '') out.mcp = true
    else if (a === 'install' && out.query === '') out.install = true
    else if (a === '--yes' || a === '-y') out.yes = true
    else if (a === '--host') {
      const next = argv[i + 1]
      if (next !== undefined) out.host = next
      i += 1
    }
    else if (a === 'run' && out.run === '' && out.query === '') {
      const next = argv[i + 1]
      if (next !== undefined) out.run = next
      i += 1
    }
    else if (a === '--help' || a === '-h') out.help = true
    else if (!a.startsWith('-')) out.query = out.query === '' ? a : `${out.query} ${a}`
  }

  return out
}

const HELP = `painel-skills -- navega skills por categoria, em qualquer ferramenta

  painel-skills              abre o navegador (precisa de terminal interativo)
  painel-skills <busca>      lista o que casa com a busca
  painel-skills --list       lista tudo, agrupado por categoria
  painel-skills --json       o catalogo categorizado em JSON, para um agente ler

  painel-skills run <nome>              imprime a skill, pronta para canalizar
  painel-skills run <nome> --copy       copia para a area de transferencia
  painel-skills run <nome> --exec codex manda para esse comando, pela entrada

  painel-skills install      instala em toda ferramenta de IA que achar na maquina
  painel-skills mcp          roda como servidor MCP (e o que o install configura)

  -o, --order <ordem>  relevancia | uso | alfabetica. No navegador, a tecla o
                       alterna entre as tres e a escolha fica guardada.
  -d, --dir <caminho>  onde procurar (pode repetir). Sem isto, procura em
                       ./.claude/skills, ./.agents/skills, ./skills,
                       ~/.claude/skills, ~/.claude/plugins/marketplaces e .../cache
      --refresh        varre de novo em vez de usar o cache (vale 24h)
  -h, --help           isto aqui

Fora do Claude Code nao ha o que executar: uma skill e instrucao escrita. Usar
ela noutra ferramenta e por o texto dela na frente do agente de la. Exemplos:

  painel-skills run gsap-core | codex exec
  painel-skills run react-expert --copy     e cole no chat da sua IDE
  painel-skills run owasp-security -x 'opencode run'

Uma skill e uma pasta com SKILL.md e frontmatter "name" e "description".
Qualquer ferramenta que guarde skills assim funciona: aponte --dir para la.`

/* -------------------------------------------------------------- as saidas */

const linhaSkill = s =>
  `  ${bold(s.name)}${s.plugin ? dim(`  ${s.plugin}`) : ''}\n    ${dim(corta(s.description, 100))}`

/** "1 skill", "2 skills": o contador vai para texto que a pessoa le. */
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many)

const corta = (t, n) => (t.length <= n ? t : `${t.slice(0, n - 1)}\u2026`)

const printList = (items, query, order) => {
  const { counts } = loadUsage()
  const alvo =
    query === ''
      ? sortBy(items, order, { counts })
      : rank(items, query, { order, counts })
  if (alvo.length === 0) {
    console.log(query === '' ? 'Nenhuma skill encontrada.' : `Nada casa com "${query}".`)

    return
  }

  if (query !== '') {
    console.log(
      bold(`${plural(alvo.length, 'skill casa', 'skills casam')} com "${query}"`) +
        dim(`  por ${LABEL[order] ?? order}\n`),
    )
    for (const s of alvo) console.log(linhaSkill(s))

    return
  }

  if (order !== 'relevancia') {
    console.log(bold(`${plural(alvo.length, 'skill', 'skills')}`) + dim(`  por ${LABEL[order] ?? order}\n`))
    for (const s of alvo) console.log(linhaSkill(s))

    return
  }

  for (const { cat, count } of catsIn(alvo)) {
    console.log(`\n${paint(bold(cat), colorOf(cat))} ${dim(`(${count})`)}`)
    for (const { sub, topic, count: n } of subsIn(alvo, cat)) {
      console.log(`  ${sub} ${dim(`(${n})`)}`)
      for (const s of alvo.filter(x => x.topics.includes(topic))) {
        console.log(`    ${s.name}`)
      }
    }
  }

  const sobra = untagged(alvo)
  if (sobra.length > 0) {
    console.log(`\n${dim(`Sem categoria (${sobra.length})`)}`)
    for (const s of sobra) console.log(`    ${s.name}`)
  }
}

/* ------------------------------------------------------- o navegador vivo */

const browse = (items, ordemInicial) => {
  const out = process.stdout
  let counts = loadUsage().counts
  let order = ordemInicial
  let view = { kind: 'home' }
  let cursor = 0
  let query = ''
  let searching = false
  let aviso = ''
  let voltaDe = { kind: 'home' }

  const rows = () => Math.max(6, (out.rows ?? 24) - 9)

  const current = () => {
    if (searching || query !== '') {
      return {
        title: `Busca "${query}"`,
        color: 'cyan',
        rows: rank(items, query, { order, counts }).map(s => ({ label: s.name, skill: s })),
      }
    }
    if (view.kind === 'sub') {
      return {
        title: `${view.cat} / ${view.sub}`,
        color: colorOf(view.cat),
        rows: sortBy(
          items.filter(s => s.topics.includes(`${view.cat}/${view.sub}`)),
          order,
          { counts },
        ).map(s => ({ label: s.name, skill: s })),
      }
    }
    if (view.kind === 'cat') {
      return {
        title: view.cat,
        color: colorOf(view.cat),
        rows: subsIn(items, view.cat).map(s => ({
          label: `${s.sub}  (${s.count})`,
          go: { kind: 'sub', cat: view.cat, sub: s.sub },
        })),
      }
    }

    const sobra = untagged(items)

    return {
      title: `${items.length} skills`,
      color: 'cyan',
      rows: [
        ...catsIn(items).map(c => ({
          label: `${c.cat}  (${c.count})`,
          go: { kind: 'cat', cat: c.cat },
          color: colorOf(c.cat),
        })),
        ...(sobra.length === 0
          ? []
          : [{ label: `Sem categoria  (${sobra.length})`, go: { kind: 'cat', cat: '' } }]),
      ],
    }
  }

  const drawSkill = skill => {
    out.write('\u001b[2J\u001b[H')
    out.write(`${bold(skill.name)}\n`)
    out.write(`${dim(skill.plugin)}\n\n`)
    out.write(`${skill.description}\n\n`)
    out.write(`${dim(skill.file)}\n`)
    if (aviso !== '') out.write(`\n${paint(aviso, 'green')}\n`)
    out.write(
      `\n${dim('c copiar   p imprimir e sair   Backspace voltar   q sair')}\n`,
    )
  }

  const draw = () => {
    if (view.kind === 'skill') {
      drawSkill(view.skill)

      return
    }
    const { title, color, rows: list } = current()
    const altura = rows()
    const janela = Math.max(0, Math.min(cursor - Math.floor(altura / 2), list.length - altura))
    const vista = list.slice(janela, janela + altura)

    out.write('\u001b[2J\u001b[H')
    out.write(`${paint(bold(title), color)}\n\n`)

    if (list.length === 0) {
      out.write(dim('  nada aqui\n'))
    }
    for (const [i, row] of vista.entries()) {
      const real = janela + i
      const marca = real === cursor ? paint('>', color) : ' '
      const texto = real === cursor ? bold(row.label) : row.label
      out.write(`${marca} ${texto}\n`)
    }

    const aqui = list[cursor]
    out.write('\n')
    if (aqui?.skill !== undefined) {
      out.write(`${dim(corta(aqui.skill.description, (out.columns ?? 80) - 4))}\n`)
      out.write(`${dim(aqui.skill.file)}\n`)
    } else {
      out.write('\n\n')
    }

    out.write(
      `\n${dim('setas mover   Enter abrir   Backspace voltar   / buscar   q sair')}\n`,
    )
    out.write(`${dim('o ordem:')} ${paint(LABEL[order] ?? order, 'yellow')}\n`)
    if (searching) out.write(`${paint('buscar: ', 'cyan')}${query}\u2588\n`)
  }

  const stdin = process.stdin
  stdin.setRawMode?.(true)
  stdin.resume()
  stdin.setEncoding('utf8')

  const sair = () => {
    stdin.setRawMode?.(false)
    stdin.pause()
    out.write('\u001b[2J\u001b[H')
  }

  draw()

  stdin.on('data', key => {
    const list = current().rows

    if (key === '\u0003') {
      sair()
      process.exit(0)
    }

    if (searching) {
      if (key === '\r' || key === '\n') searching = false
      else if (key === '\u001b') {
        searching = false
        query = ''
      } else if (key === '\u007f') {
        if (query === '') searching = false
        else query = query.slice(0, -1)
      } else if (key >= ' ') query += key
      cursor = 0
      draw()

      return
    }

    if (view.kind === 'skill') {
      const skill = view.skill
      if (key === 'q') {
        sair()
        process.exit(0)
      } else if (key === 'c') {
        const r = copy(payload(skill))
        if (r.ok) counts = bump(skill.name).counts
        aviso = r.ok ? `${skill.name} copiada para a area de transferencia` : r.why
      } else if (key === 'p' || key === '\r' || key === '\n') {
        bump(skill.name)
        sair()
        process.stdout.write(`${payload(skill)}\n`)
        process.exit(0)
      } else if (key === '\u007f' || key === '\u001b') {
        view = voltaDe
        aviso = ''
      }
      draw()

      return
    }

    if (key === 'q' || key === '\u001b') {
      sair()
      process.exit(0)
    } else if (key === '\u001b[B' || key === 'j') cursor = Math.min(cursor + 1, list.length - 1)
    else if (key === '\u001b[A' || key === 'k') cursor = Math.max(cursor - 1, 0)
    else if (key === 'o') {
      order = nextOrder(order)
      saveOrder(order)
      cursor = 0
    } else if (key === '/') {
      searching = true
      query = ''
      cursor = 0
    } else if (key === '\u007f') {
      if (query !== '') {
        query = ''
      } else if (view.kind === 'sub') view = { kind: 'cat', cat: view.cat }
      else if (view.kind === 'cat') view = { kind: 'home' }
      cursor = 0
    } else if (key === '\r' || key === '\n') {
      const aqui = list[cursor]
      if (aqui?.go !== undefined) {
        view = aqui.go
        cursor = 0
      } else if (aqui?.skill !== undefined) {
        voltaDe = view
        view = { kind: 'skill', skill: aqui.skill }
        aviso = ''
      }
    }

    draw()
  })
}

/* -------------------------------------------------------------------- main */

const instalar = args => {
    const { apply, command, detect, plan } = instalarModulo
    const cmd = command(process.execPath, fileURLToPath(new URL('./skills.mjs', import.meta.url)))

    let achados = detect().filter(h => h.present)
    if (args.host !== '') achados = detect().filter(h => h.id === args.host)

    if (achados.length === 0) {
      console.log(
        args.host === ''
          ? 'Nao achei nenhuma ferramenta de IA conhecida nesta maquina.'
          : `Nao conheco a ferramenta "${args.host}".`,
      )
      console.log(dim('\nConhecidas: ' + detect().map(h => h.id).join(', ')))
      console.log(dim('Para configurar na mao, veja: painel-skills install --host <id> --dry'))

      return
    }

    const planos = achados.map(h => plan(h, cmd))

    console.log(bold('O que vou fazer:\n'))
    for (const p of planos) {
      const marca =
        p.acao === 'ja-esta' ? dim('ja esta') :
        p.acao === 'criar' ? paint('criar', 'green') :
        p.acao === 'acrescentar' ? paint('acrescentar', 'green') :
        p.acao === 'anexar-toml' ? paint('acrescentar', 'green') :
        paint('nao entendi o arquivo', 'yellow')

      console.log(`  ${marca}  ${bold(p.host.label)}`)
      console.log(`    ${dim(p.file)}`)
      if (p.host.note !== undefined) console.log(`    ${dim(p.host.note)}`)
      if (p.acao === 'nao-entendi') {
        console.log(dim('    o arquivo existe mas nao e JSON valido; acrescente na mao:'))
        console.log(p.trecho.split('\n').map(l => '    ' + l).join('\n'))
      }
    }

    const vaiMexer = planos.filter(p => p.acao !== 'ja-esta' && p.acao !== 'nao-entendi')
    if (vaiMexer.length === 0) {
      console.log(dim('\nNada a fazer.'))

      return
    }

    console.log(dim(`\nUma copia .bak e guardada antes de gravar.`))

    if (!args.yes) {
      console.log(bold('\nRode de novo com --yes para gravar.'))

      return
    }

    console.log('')
    for (const p of vaiMexer) {
      const r = apply(p)
      if (r.ok) console.log(`  ${paint('ok', 'green')}  ${p.host.label}`)
      else console.log(`  ${paint('falhou', 'red')}  ${p.host.label}: ${r.why}`)
    }
    console.log(dim('\nReinicie a ferramenta para ela ler a configuracao nova.'))
  }

const main = () => {
  const args = parseArgs(process.argv.slice(2))

  if (args.install) {
    instalar(args)

    return
  }

  if (args.mcp) {
    // Nada pode ir para a saida padrao aqui: ela e o canal do protocolo.
    import('./mcp.mjs').then(m => m.serve())

    return
  }
  if (args.help) {
    console.log(HELP)

    return
  }

  const roots = args.dirs.length > 0 ? args.dirs : defaultRoots()
  if (roots.length === 0) {
    console.error('Nenhuma pasta de skills encontrada. Aponte uma com --dir <caminho>.')
    process.exitCode = 1

    return
  }

  const { skills, cached } = catalog({ roots, refresh: args.refresh })
  const items = tag(skills)

  // A da linha de comando manda; senao a ultima escolhida; senao relevancia.
  const guardada = savedOrder()
  const order = isOrder(args.order)
    ? args.order
    : isOrder(guardada)
      ? guardada
      : 'relevancia'
  if (args.order !== '' && !isOrder(args.order)) {
    console.error(`ordem "${args.order}" nao existe; use relevancia, uso ou alfabetica.`)
    process.exitCode = 1

    return
  }

  if (args.run !== '') {
    const achado = pick(items, args.run)
    if (achado.erro !== undefined) {
      console.error(achado.erro)
      process.exitCode = 1

      return
    }

    const texto = payload(achado.skill)
    bump(achado.skill.name)

    if (args.exec !== '') {
      const r = pipeTo(args.exec, texto)
      if (!r.ok) {
        console.error(r.why)
        process.exitCode = 1
      } else process.exitCode = r.status
    } else if (args.copy) {
      const r = copy(texto)
      if (r.ok) console.error(`${achado.skill.name} copiada (${texto.length} caracteres)`)
      else {
        console.error(r.why)
        process.exitCode = 1
      }
    } else {
      // Sem flag, vai para a saida padrao: e o que permite o pipe.
      process.stdout.write(`${texto}\n`)
    }

    return
  }

  if (args.json) {
    console.log(
      JSON.stringify(
        { total: items.length, categories: tree(items), uncategorized: untagged(items) },
        null,
        2,
      ),
    )

    return
  }

  if (args.list || args.query !== '' || process.stdin.isTTY !== true) {
    printList(items, args.query, order)
    if (!cached) console.error(dim('\n(catalogo varrido agora e guardado por 24h)'))

    return
  }

  browse(items, order)
}

main()
