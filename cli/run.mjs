/**
 * Entregar uma skill para a ferramenta que voce estiver usando.
 *
 * Fora do Claude Code nao ha o que "executar": uma skill e instrucao escrita.
 * Usar ela noutra ferramenta e por o texto dela na frente do agente de la.
 * Entao: imprimir (para canalizar), copiar, ou mandar direto num comando.
 */

import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { platform } from 'node:process'

/** O corpo do SKILL.md, sem o frontmatter. */
export const body = text => {
  if (!text.startsWith('---')) return text.trim()
  const fim = text.indexOf('\n---', 3)
  if (fim < 0) return text.trim()

  return text.slice(fim + 4).trim()
}

/**
 * O texto que vai para a outra ferramenta.
 *
 * Leva o caminho da pasta porque muita skill manda ler um arquivo ao lado
 * (reference.md, examples/): sem isso o agente de la nao acha.
 */
export const payload = skill => {
  const texto = readFileSync(skill.file, 'utf8')

  return [
    `# ${skill.name}`,
    '',
    skill.description === '' ? null : skill.description,
    skill.description === '' ? null : '',
    `Os arquivos desta skill estao em: ${dirname(skill.file)}`,
    '',
    '---',
    '',
    body(texto),
  ]
    .filter(l => l !== null)
    .join('\n')
}

/** O comando que copia, por sistema. */
export const clipCommand = (os = platform) =>
  os === 'win32'
    ? { cmd: 'clip', args: [] }
    : os === 'darwin'
      ? { cmd: 'pbcopy', args: [] }
      : { cmd: 'xclip', args: ['-selection', 'clipboard'] }

/**
 * Copia para a area de transferencia.
 *
 * windowsHide: true em todo processo filho -- sem ele o Windows abre uma
 * janela de console na tela de quem esta usando, por um comando que dura 50 ms.
 */
export const copy = (text, os = platform) => {
  const { cmd, args } = clipCommand(os)
  try {
    const r = spawnSync(cmd, args, { input: text, windowsHide: true })
    if (r.error !== undefined || r.status !== 0) {
      return {
        ok: false,
        why:
          os === 'linux'
            ? 'nao consegui copiar (instale xclip ou use | wl-copy)'
            : `nao consegui copiar com ${cmd}`,
      }
    }

    return { ok: true }
  } catch {
    return { ok: false, why: `nao consegui rodar ${cmd}` }
  }
}

/** Manda o texto para um comando, pela entrada padrao. */
export const pipeTo = (line, text) => {
  const parts = tokenize(line)
  const cmd = parts[0]
  if (cmd === undefined || cmd === '') return { ok: false, why: 'comando vazio' }

  try {
    const r = spawnSync(cmd, parts.slice(1), {
      input: text,
      stdio: ['pipe', 'inherit', 'inherit'],
      windowsHide: true,
      shell: false,
    })
    if (r.error !== undefined) return { ok: false, why: `nao consegui rodar ${cmd}` }

    return { ok: true, status: r.status ?? 0 }
  } catch {
    return { ok: false, why: `nao consegui rodar ${cmd}` }
  }
}

/** A skill pelo nome exato, ou o que mais se parece. */
export const pick = (items, name) => {
  const exata = items.find(s => s.name === name)
  if (exata !== undefined) return { skill: exata }

  const perto = items.filter(s => s.name.toLowerCase().includes(name.toLowerCase()))
  if (perto.length === 1) return { skill: perto[0] }
  if (perto.length === 0) return { erro: `nao achei skill com "${name}"` }

  return { erro: `"${name}" casa com ${perto.length}: ${perto.slice(0, 8).map(s => s.name).join(', ')}` }
}

/**
 * Parte a linha de comando respeitando aspas.
 *
 * Partir por espaco quebrava um -x com argumento entre aspas. A alternativa
 * seria shell: true, que convida injecao e, no Windows, mexe com janela de
 * console. Um tokenizador resolve sem nenhum dos dois.
 */
export const tokenize = line => {
  const out = []
  let atual = ''
  let aspa = null
  let tem = false

  for (const ch of line.trim()) {
    if (aspa !== null) {
      if (ch === aspa) aspa = null
      else atual += ch
    } else if (ch === "'" || ch === '"') {
      aspa = ch
      tem = true
    } else if (/\s/.test(ch)) {
      if (atual !== '' || tem) out.push(atual)
      atual = ''
      tem = false
    } else atual += ch
  }
  if (atual !== '' || tem) out.push(atual)

  return out
}
