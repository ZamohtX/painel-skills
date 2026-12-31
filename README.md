# painel-skills

Um painel navegavel para as skills e os plugins do Claude Code, no lugar de uma
lista unica. Abre com `/painel-skills` ou `/sk`.

## Como navegar

Tres abas, sempre no rodape: **s** Skills, **p** Plugins, **v** Favoritas.

- `setas` e `Enter` andam pelo seletor
- `/` abre a busca; `Backspace` com o campo vazio fecha
- `r` roda a skill em foco, `f` favorita
- `b` ou `Backspace` sobe um nivel
- `o` troca a ordem da lista
- `,` e `.` mudam de pagina quando a lista e longa

As **skills** vao em categoria e, dentro dela, subcategoria. As **favoritas**
ficam entre sessoes. Os **plugins** tem a mesma navegacao: categoria, plugins
daquela categoria, skills do plugin.

## As categorias

Nao ha lista fechada. Um topico e a string `Categoria/Subcategoria`, e vem de
dois lugares que convivem no mesmo espaco:

1. **As regras** (`hooks/topics.ts`), 45 delas, que classificam de graca no
   instante em que o painel abre.
2. **O modelo**, pelo botao `Classificar`. Ele recebe as categorias que ja
   existem, reaproveita as que servem e **cria topicos novos so para o que elas
   nao cobrem**. O resultado fica no store: nao e refeito a cada sessao.

Uma skill cai em quantos topicos fizerem sentido. Um plugin herda os topicos
mais comuns entre as skills que fornece, ate o modelo dizer melhor.

As telas se montam a partir dos topicos que existem de fato, entao uma categoria
que o modelo inventou aparece sozinha, sem mudar codigo.

## A ordem da lista

Tres, e a pessoa alterna com `o` (ou o botao `Ordem`, que existe porque fora do
terminal nao chega tecla nenhuma):

| ordem | o que faz |
| --- | --- |
| **relevancia** | com busca, pontua o casamento; sem busca, nao mexe |
| **mais usadas** | as que voce mais rodou primeiro |
| **A-Z** | alfabetica, ignorando uso e busca |

A escolha fica guardada entre sessoes, como as favoritas.

**Relevancia nao e substring.** Procurar `test` trazia antes qualquer skill com
essas quatro letras em qualquer lugar, na ordem alfabetica -- `ab-hook-tester`
na frente de `test`. Agora pontua: nome exato, depois comeco do nome, depois
palavra inteira, depois pedaco do nome, e so no fim a descricao; nome curto
desempata, e o uso desempata depois dele.

**"Mais usadas" conta quem entrega a skill, nao quem passeia por ela**: rodar,
copiar, `run`, `skills_get` e `prompts/get` contam; abrir a tela nao. Contar
navegacao faria a ordem virar "mais passeadas".

O plugin guarda a contagem no `$.store` e o navegador em
`~/.painel-skills/usage.json` -- sao duas contagens, porque um plugin nao
alcanca o disco. `PAINEL_SKILLS_HOME` muda essa pasta.

## Instalar

```
/plugin marketplace add ZamohtX/painel-skills
/plugin install painel-skills@painel-skills
```

Ou, da linha de comando:

```
claude plugin install painel-skills --marketplace ZamohtX/painel-skills --scope user
```

Carrega em toda sessao. Para remover: `claude plugin uninstall painel-skills`.

## Onde roda

O painel desenha nas quatro superficies do Claude Code: terminal, VS Code,
aplicativo e celular. O desenho sabe em qual esta (`e.surface`), porque o que
e certo num e errado no outro:

| | terminal | fora dele |
| --- | --- | --- |
| abas | `[s Skills]`, Button `plain` | botao nativo, a atual `primary` |
| espaco entre blocos | linha em branco | `gap` do Box |
| rodape | preso embaixo por `height="100%"` | flui com o conteudo |
| atalho de tecla | anunciado e funcionando | nao anunciado |
| texto | `truncate-end`, 1 linha | `wrap`, ate 2 |

O ultimo ponto importa: **`ui.key` so e levantado no terminal**. Prometer `r
rodar` num painel do VS Code seria mentira, entao fora do terminal tudo se faz
por clique, e os atalhos somem do rodape.

Cinco testes montam o painel em `vscode`, `desktop` e `mobile` e conferem isso.

## Limites conhecidos, medidos

- **O `Select` do motor aceita de 1 a 64 opcoes.** Passar disso faz ele recusar
  a arvore inteira e o pane fica em branco, sem nem os botoes. Por isso as
  listas vao paginadas, 60 por pagina, com a pagina derivada do item em foco
  para o `value` estar sempre entre as opcoes desenhadas.
- **O hook `ui.key` tem 50 ms para responder, chamadas a `$` incluidas.** Ler o
  estado pelo motor (pior ainda, listar os comandos) estoura esse orcamento e a
  tecla vaza para a tela. Por isso o desenho deixa um espelho em memoria
  (`snap`) e a decisao de tecla nao chama o motor: `hooks/keys.ts` e uma funcao
  pura, testada a parte.
- A aba de plugins sai de `$.command.list()`, entao um plugin so de hooks ou so
  de MCP nao aparece: o motor nao expoe a lista de plugins a um plugin.
- `/skills` continua sendo do motor. Um plugin so pode colorir o rotulo da
  linha; a ordem, o filtro e o que a linha roda seguem dele.

## Instalar em qualquer ferramenta

```
painel-skills install          mostra o que faria, em cada ferramenta que achar
painel-skills install --yes    grava
```

Ele reconhece o que esta na maquina e escreve no formato de cada uma:

| ferramenta | arquivo | forma |
| --- | --- | --- |
| Claude Code | `~/.claude.json` | `mcpServers` |
| VS Code (Copilot) | `<User>/mcp.json` | `servers`, com `type: stdio` |
| Cursor | `~/.cursor/mcp.json` | `mcpServers` |
| Windsurf | `~/.codeium/windsurf/mcp_config.json` | `mcpServers` |
| Claude Desktop | `claude_desktop_config.json` | `mcpServers` |
| OpenCode | `~/.config/opencode/opencode.json` | `mcp`, com `type: local` |
| Codex | `~/.codex/config.toml` | secao `[mcp_servers.painel-skills]` |

O denominador comum e **MCP**: e o unico "plugin" que todas entendem igual.

O servidor fala as **tres** superficies do protocolo, e nao so ferramentas,
porque cada uma aparece num lugar diferente da outra ferramenta:

| superficie | onde aparece |
| --- | --- |
| `tools` | o agente chama sozinho quando acha que precisa |
| `prompts` | **uma skill por prompt**, no menu de prompts do cliente |
| `resources` | o cliente anexa o arquivo ao contexto |

So com `tools`, a skill existia mas ninguem via: era preciso saber perguntar por
ela. Uma skill por prompt e o que a poe na interface de quem esta usando.

As ferramentas:

- `skills_categories` -- o que existe, por categoria
- `skills_search` -- achar a skill certa; aceita `order`
- `skills_get` -- a skill inteira, **com a lista dos arquivos que a acompanham**
- `skills_file` -- ler um desses arquivos

`skills_file` existe porque entregar so o caminho da pasta assumia que o agente
do outro lado tem acesso ao disco. Quando o servidor roda noutra maquina, ou a
ferramenta nao da sistema de arquivos ao agente, a skill mandava ler
`reference.md` e ninguem conseguia. Agora o servidor le e entrega.

Os recursos sao `skill://<nome>/SKILL.md`, um por skill, mais o molde
`skill://{name}/{path}` para qualquer anexo -- molde em vez de lista porque
enumerar todo arquivo de 758 skills seriam milhares de entradas e uma varredura
de disco a cada pedido.

**O caminho do anexo nunca sai da pasta da skill.** Ele vem de fora, entao passa
por duas guardas: `resolve()` mata `../`, e `realpath()` mata o link simbolico
que aponta para fora e que `resolve()` nao tem como ver. Caminho absoluto e
recusado de saida. Ha teste para cada um desses casos, com link de verdade.

Cuidados que o `install` toma, porque mexer na configuracao dos outros e serio:

- **Nunca grava sem `--yes`.** Sem a flag, so mostra o plano.
- **Nunca sobrescreve**: le o que existe, acrescenta a nossa entrada, mantem o resto.
- **Guarda um `.bak`** antes de tocar num arquivo que ja existia.
- **Arquivo que nao e JSON valido fica intacto**, e ele imprime o trecho para voce
  colar na mao. Perder a configuracao de alguem e pior que nao instalar.

### O que eu pude verificar

Nesta maquina so havia **Claude Code e VS Code**, entao so nesses dois a
deteccao foi conferida de verdade. Para as outras cinco, a forma do arquivo vem
da documentacao delas e esta coberta por teste de unidade -- mas nao por um
teste contra a ferramenta instalada. Se uma recusar, me diga qual.

## O navegador de linha de comando

O painel e um plugin, e so o motor do Claude Code carrega um plugin dele. Para
Cursor, Codex, OpenCode ou um terminal pelado, o mesmo catalogo vem por outro
caminho: um programa sem dependencia nenhuma.

```
npx painel-skills              # navega: setas, Enter, Backspace, / buscar, q sair
npx painel-skills gsap         # lista o que casa com a busca
npx painel-skills --list       # tudo, agrupado por categoria
npx painel-skills --json       # o catalogo categorizado, para um agente ler
npx painel-skills test -o uso  # ordem: relevancia | uso | alfabetica
```

Ou `npm i -g painel-skills` e chame `skills`.

**O `--json` e o que faz valer em qualquer ferramenta**: um agente do Codex ou
do OpenCode chama o comando e recebe o catalogo ja em categoria, subcategoria e
skill, com o caminho de cada SKILL.md. Nao precisa saber nada do Claude Code.

### Usar uma skill na outra ferramenta

Fora do Claude Code nao ha o que executar: uma skill e instrucao escrita. Usar
ela noutra ferramenta e por o texto dela na frente do agente de la.

```
painel-skills run gsap-core | codex exec
painel-skills run react-expert --copy        e cole no chat da sua IDE
painel-skills run owasp-security -x "opencode run"
```

No navegador, Enter numa skill abre o detalhe: `c` copia, `p` imprime e sai.
A tecla `o` alterna a ordem, e a escolha fica guardada para a proxima vez.

O texto entregue leva **o caminho da pasta da skill**, porque muita skill manda
ler um arquivo ao lado (`reference.md`, `examples/`): sem isso o agente da outra
ferramenta nao acha os anexos.

Um nome parcial serve (`run react`). Casando com varias, ele lista e para, em
vez de adivinhar: `run gsap` avisa que casa com 8.

O `--exec` parte o comando respeitando aspas, **sem shell**: nada de injecao, e
no Windows nada de janela de console (todo processo filho leva `windowsHide`).

### Onde ele procura

Uma skill e uma pasta com `SKILL.md` e frontmatter `name` e `description` --
a convencao portatil, nao um detalhe do Claude Code. Sem dizer nada, procura em
`./.claude/skills`, `./.agents/skills`, `./skills`, `~/.claude/skills`,
`~/.claude/plugins/marketplaces` e `~/.claude/plugins/cache`. Para uma
ferramenta que guarde noutro canto: `--dir <caminho>`, repetindo quanto quiser.

A primeira varredura leva ~17 s (sao repositorios inteiros) e fica guardada por
24 h; depois abre em ~10 ms. `--refresh` varre de novo.

### A regra mora num lugar so

`hooks/topics.ts` e a fonte. `cli/topics.mjs` e **gerado** dela por
`node cli/gen-topics.mjs`, porque o plugin roda num motor que le TypeScript e o
navegador tem que rodar em node 18. Um teste compara os dois e falha se alguem
mudar a regra sem regerar.

A ordenacao nao precisou de gerador: `cli/order.mjs` nao importa nada e nao toca
em disco, entao o motor carrega ele direto e `hooks/order.ts` e so um reexport.
Uma implementacao, dois tempos de execucao, nada para sair de sincronia. As
contagens de uso chegam como dado, de quem as guarda de cada lado.

### Duas coisas que a varredura ensinou

- **Quase toda skill e instalada como link simbolico** (123 de 140 em
  `~/.claude/skills` nesta maquina). `dirent.isDirectory()` e falso para link:
  a primeira versao escondia a maioria das skills sem avisar. `statSync` segue o
  link; um conjunto de caminhos reais impede laco.
- **Nem toda pasta com `SKILL.md` e uma folha.** Parar de descer ao achar um
  parecia uma otimizacao obvia e custou 214 skills de 758. Nao vale os 2,6 s.

```
npm test     # 55 testes, node:test, sem o motor por perto
```

Um deles confere que **tudo que o executavel importa esta em `files` do
`package.json`**. Esse erro ja aconteceu aqui: ao partir a ordenacao em modulos
novos, a lista continuou com os antigos; `npm test` passava, porque roda da
pasta do projeto onde tudo existe, e o pacote publicado quebraria no primeiro
import.

Outro detalhe que custou caro: os testes gravavam na contagem de uso **de
verdade** de quem rodasse, porque `prompts/get` conta uso. Por isso
`PAINEL_SKILLS_HOME` existe, e o arquivo de teste aponta para uma pasta
temporaria antes de qualquer coisa.

## Verificar

```
claude plugin validate painel-skills
claude plugin test painel-skills
```

52 testes em 9 arquivos. O que o kit **nao** alcanca: disparar `ui.key` num Pane
(so num `Client`), entao a fiacao entre o evento e `decideKey` nao tem teste —
a tabela de decisao tem.

## O que ainda nao faz

Para ser honesto sobre o escopo, comparado com as outras ferramentas do mesmo
espaco:

- **Nao instala nem atualiza skills.** So navega o que ja esta no disco. Quem
  faz isso: `skilz-cli`, `skills.sh`, `skillz`.
- **Nao executa script de skill.** Entrega texto e arquivo, nunca roda nada.
- **Nao avisa de risco antes de usar uma skill**, que e instrucao que o agente
  vai seguir. So faria sentido junto com instalacao.

A classificacao tambem nunca foi medida contra um gabarito: da para ver que as
categorias saem plausiveis, mas nao ha numero nenhum dizendo quao boas sao.
