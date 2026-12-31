/**
 * Instalar em qualquer ferramenta, reconhecendo qual esta na maquina.
 *
 * Cada uma guarda a configuracao num lugar e num formato proprio, mas todas
 * falam MCP. Entao a tabela abaixo sabe, por ferramenta, onde fica o arquivo e
 * que forma tem a entrada; o resto e igual.
 *
 * Nunca sobrescreve o arquivo: le o que existe, acrescenta a nossa entrada e
 * guarda uma copia antes de gravar.
 */

import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir, platform } from 'node:os'
import { dirname, join } from 'node:path'

const NOME = 'painel-skills'

/** Como esta maquina deve chamar o servidor. */
export const command = (execPath, scriptPath) => ({
  command: execPath,
  args: [scriptPath, 'mcp'],
})

/* ------------------------------------------------------------ as ferramentas */

export const hosts = (home = homedir(), os = platform()) => {
  const appdata = process.env.APPDATA ?? join(home, 'AppData', 'Roaming')
  const vscodeUser =
    os === 'win32'
      ? join(appdata, 'Code', 'User')
      : os === 'darwin'
        ? join(home, 'Library', 'Application Support', 'Code', 'User')
        : join(home, '.config', 'Code', 'User')

  return [
    {
      id: 'claude-code',
      label: 'Claude Code',
      // Aqui o plugin nativo e melhor que MCP; o install so avisa.
      marker: join(home, '.claude'),
      file: join(home, '.claude.json'),
      shape: 'mcpServers',
      note: 'tambem aceita o plugin nativo, que da o painel completo',
    },
    {
      id: 'vscode',
      label: 'VS Code (Copilot)',
      marker: vscodeUser,
      file: join(vscodeUser, 'mcp.json'),
      shape: 'vscode',
    },
    {
      id: 'cursor',
      label: 'Cursor',
      marker: join(home, '.cursor'),
      file: join(home, '.cursor', 'mcp.json'),
      shape: 'mcpServers',
    },
    {
      id: 'windsurf',
      label: 'Windsurf',
      marker: join(home, '.codeium', 'windsurf'),
      file: join(home, '.codeium', 'windsurf', 'mcp_config.json'),
      shape: 'mcpServers',
    },
    {
      id: 'claude-desktop',
      label: 'Claude Desktop',
      marker:
        os === 'win32'
          ? join(appdata, 'Claude')
          : os === 'darwin'
            ? join(home, 'Library', 'Application Support', 'Claude')
            : join(home, '.config', 'Claude'),
      file:
        os === 'win32'
          ? join(appdata, 'Claude', 'claude_desktop_config.json')
          : os === 'darwin'
            ? join(home, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json')
            : join(home, '.config', 'Claude', 'claude_desktop_config.json'),
      shape: 'mcpServers',
    },
    {
      id: 'opencode',
      label: 'OpenCode',
      marker: join(home, '.config', 'opencode'),
      file: join(home, '.config', 'opencode', 'opencode.json'),
      shape: 'opencode',
    },
    {
      id: 'codex',
      label: 'Codex',
      marker: join(home, '.codex'),
      file: join(home, '.codex', 'config.toml'),
      shape: 'toml',
    },
  ]
}

export const detect = (all = hosts()) =>
  all.map(h => ({ ...h, present: existsSync(h.marker) }))

/* --------------------------------------------------- montar a configuracao */

const lerJson = file => {
  if (!existsSync(file)) return {}
  try {
    const txt = readFileSync(file, 'utf8').trim()

    return txt === '' ? {} : JSON.parse(txt)
  } catch {
    return null
  }
}

/** O JSON com a nossa entrada posta, sem mexer no resto. */
export const withEntry = (atual, shape, cmd) => {
  const o = { ...atual }

  if (shape === 'vscode') {
    o.servers = { ...(o.servers ?? {}), [NOME]: { type: 'stdio', ...cmd } }
  } else if (shape === 'opencode') {
    o.mcp = {
      ...(o.mcp ?? {}),
      [NOME]: { type: 'local', command: [cmd.command, ...cmd.args], enabled: true },
    }
  } else {
    o.mcpServers = { ...(o.mcpServers ?? {}), [NOME]: { ...cmd } }
  }

  return o
}

/** A secao TOML do Codex, que nao e JSON. */
export const tomlEntry = cmd =>
  [
    `[mcp_servers.${NOME}]`,
    `command = ${JSON.stringify(cmd.command)}`,
    `args = [${cmd.args.map(a => JSON.stringify(a)).join(', ')}]`,
  ].join('\n')

/** Ja esta la? Evita escrever a toa e avisar errado. */
export const alreadyThere = (atual, shape) =>
  shape === 'vscode'
    ? atual?.servers?.[NOME] !== undefined
    : shape === 'opencode'
      ? atual?.mcp?.[NOME] !== undefined
      : atual?.mcpServers?.[NOME] !== undefined

/* ------------------------------------------------------------------ aplicar */

/** O que seria feito numa ferramenta, sem fazer. */
export const plan = (host, cmd) => {
  if (host.shape === 'toml') {
    const texto = existsSync(host.file) ? readFileSync(host.file, 'utf8') : ''
    if (texto.includes(`[mcp_servers.${NOME}]`)) {
      return { host, acao: 'ja-esta', file: host.file }
    }

    return { host, acao: 'anexar-toml', file: host.file, trecho: tomlEntry(cmd) }
  }

  const atual = lerJson(host.file)
  if (atual === null) {
    return { host, acao: 'nao-entendi', file: host.file, trecho: JSON.stringify(withEntry({}, host.shape, cmd), null, 2) }
  }
  if (alreadyThere(atual, host.shape)) return { host, acao: 'ja-esta', file: host.file }

  return {
    host,
    acao: existsSync(host.file) ? 'acrescentar' : 'criar',
    file: host.file,
    conteudo: withEntry(atual, host.shape, cmd),
  }
}

/** Faz o que o plano diz. Guarda copia do arquivo antes de mexer. */
export const apply = p => {
  if (p.acao === 'ja-esta' || p.acao === 'nao-entendi') return { ok: true, feito: false }

  try {
    mkdirSync(dirname(p.file), { recursive: true })
    if (existsSync(p.file)) copyFileSync(p.file, `${p.file}.bak`)

    if (p.acao === 'anexar-toml') {
      const antes = existsSync(p.file) ? readFileSync(p.file, 'utf8') : ''
      const sep = antes === '' || antes.endsWith('\n\n') ? '' : antes.endsWith('\n') ? '\n' : '\n\n'
      writeFileSync(p.file, `${antes}${sep}${p.trecho}\n`)
    } else {
      writeFileSync(p.file, `${JSON.stringify(p.conteudo, null, 2)}\n`)
    }

    return { ok: true, feito: true }
  } catch (cause) {
    return { ok: false, why: String(cause) }
  }
}
