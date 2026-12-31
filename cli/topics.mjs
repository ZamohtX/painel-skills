// GERADO por cli/gen-topics.mjs a partir de hooks/topics.ts. Nao editar aqui.
// Para mudar uma regra, edite hooks/topics.ts e rode: node cli/gen-topics.mjs

const CORES = new Map([
  ['Desenvolvimento', 'blue'],
  ['Design', 'green'],
  ['Seguranca', 'red'],
  ['Marketing', 'magenta'],
  ['Dados e IA', 'cyan'],
  ['Ferramentas criativas', 'yellow'],
  ['Documentos', 'white'],
  ['Fluxo de trabalho', 'cyan'],
  ['Negocio', 'green'],
])

export const colorOf = cat => CORES.get(cat) ?? 'gray'

export const TOPICS = [
  { cat: 'Desenvolvimento', sub: 'Front-end', test: /react-expert|nextjs|vue-expert|nuxt|angular|javascript-pro|typescript-pro|frontend-design|design-taste-frontend|premium-frontend|minimalist-ui|industrial-brutalist|shadcn|ui-styling|tailwind|expo-dom|expo-web/ },
  { cat: 'Desenvolvimento', sub: 'Back-end', test: /nestjs|django|flask|fastapi|laravel|rails|spring-boot|dotnet|golang-pro|php-pro|python-pro|csharp|java-architect|websocket|graphql|api-designer|microservices|wordpress|shopify|salesforce/ },
  { cat: 'Desenvolvimento', sub: 'Full-stack', test: /fullstack-guardian|feature-forge|spec-miner/ },
  { cat: 'Desenvolvimento', sub: 'Mobile', test: /expo-|eas-|react-native|flutter|swift|kotlin|android-widget|iphone-widget|mobile-app-ui|app-clip|roku|brownfield/ },
  { cat: 'Desenvolvimento', sub: 'Banco de dados', test: /postgres|sql-pro|database-optimizer|supabase|firebase-expert|prisma/ },
  { cat: 'Desenvolvimento', sub: 'DevOps e infra', test: /devops-engineer|kubernetes|terraform|cloud-architect|sre-engineer|monitoring|chaos-engineer|devcontainer|eas-hosting|eas-workflows/ },
  { cat: 'Desenvolvimento', sub: 'Linguagens', test: /rust-engineer|cpp-pro|modern-cpp|modern-python|golang-pro|csharp-developer|php-pro|python-pro|typescript-pro|javascript-pro|kotlin-specialist|swift-expert|embedded|cli-developer|game-developer/ },
  { cat: 'Desenvolvimento', sub: 'Testes', test: /test-master|playwright|mutation-testing|property-based|testing-handbook|harness-writing|coverage-analysis|codex-qa|opencode-qa|expo-skill-eval/ },
  { cat: 'Desenvolvimento', sub: 'Arquitetura', test: /architecture-designer|microservices|legacy-modernizer|cloud-architect|mcp-developer|hyperplan|project-structure|api-designer/ },
  { cat: 'Design', sub: 'UI e UX', test: /ui-ux-pro|mobile-app-ui|minimalist-ui|shadcn|material|frontend-design|premium-frontend|industrial-brutalist|stitch|native-ui|expo-ui|swiftui|design-system|design-taste/ },
  { cat: 'Design', sub: 'Estilos visuais', test: /brutalism|glassmorphism|neumorphism|claymorphism|skeumorphism|neobrutalism|minimal|retro|vintage|neon|gradient|geometric|futuristic|cosmic|dithered|doodle|riso|paper|sketch|bento|colorful|vibrant|terracotta|cafe|matrix|pacman|sega|tetris|flat|mono|bold|clean|sleek|refined|premium|professional|corporate|enterprise|editorial|artistic|creative|expressive|dramatic|immersive|spacious|friendly|fantasy|industrial|contemporary|modern|impeccable|pulse|levels|square|perspective|power|agentic|banner-design/ },
  { cat: 'Design', sub: 'Modelagem 3D', test: /r3f-best|three-best|figma-3d|perspective|immersive|cosmic|figma-shaders/ },
  { cat: 'Design', sub: 'Motion e animacao', test: /gsap|hyperframes|motion-graphics|implement-motion|use-motion|remotion|animate/ },
  { cat: 'Design', sub: 'Visualizacao de dados', test: /dataviz|graphify|create-viz|data-visualization|build-dashboard|generate-diagram|diagramming/ },
  { cat: 'Design', sub: 'Branding', test: /brand|design-system|banner-design|extract_brand|positioning/ },
  { cat: 'Seguranca', sub: 'Auditoria de codigo', test: /claude-security|owasp|audit|zeroize|(^|:|-)c-review|rust-review|trailmark|insecure-defaults|sharp-edges|entry-point|agentic-actions|supply-chain|dimensional-analysis|code-maturity|security-research|security-review|attack-surface|tech-debt-audit|ponytail-audit/ },
  { cat: 'Seguranca', sub: 'Fuzzing', test: /aflpp|libfuzzer|libafl|cargo-fuzz|atheris|ruzzy|ossfuzz|fuzzing|harness-writing|wycheproof/ },
  { cat: 'Seguranca', sub: 'Scanners', test: /semgrep|codeql|static-analysis|snyk|yara|firebase-apk|burpsuite|scan-apk|secret_scan|iac/ },
  { cat: 'Seguranca', sub: 'Contratos e blockchain', test: /building-secure-contracts|algorand|cairo|cosmos|solana|substrate|ton-vulnerability|token-integration|evm/ },
  { cat: 'Seguranca', sub: 'Triagem de achados', test: /fp-check|vulnerability-triage|cvss|differential-review|variant-analysis|regression-hunt|patching-bugs|post-patch|brocards|spec-to-code/ },
  { cat: 'Seguranca', sub: 'Criptografia', test: /constant-time|zeroize|crypto-protocol|proverif|writing-lean-proofs|dwarf-expert/ },
  { cat: 'Marketing', sub: 'Social media', test: /instagram-skills|postiz|(^|:)social|(^|:)ig-|x-thread|linkedin|reel|carousel|story-sequencer|hashtag|community-|influencer|ugc-|collab-outreach|creator-outreach|bio-profile/ },
  { cat: 'Marketing', sub: 'Conteudo e copy', test: /content-|copywriting|copy-editing|storytelling|hook-|viral|caption|on-screen-text|cta-writer|dm-script|comment-|series-planner|trend-spotter/ },
  { cat: 'Marketing', sub: 'SEO', test: /(^|:)seo|schema|site-architecture|programmatic-seo|link-building|directory-submissions|(^|:)aso|ai-seo|free-tools/ },
  { cat: 'Marketing', sub: 'Ads e conversao', test: /(^|:)ads|ad-creative|paid-social|ab-testing|ab-hook|(^|:)cro|paywalls|popups|offers|pricing|launch|referrals/ },
  { cat: 'Marketing', sub: 'E-mail e ciclo de vida', test: /(^|:)emails|cold-email|(^|:)sms|lead-magnets|onboarding|signup|churn|prospecting|sales-enablement/ },
  { cat: 'Marketing', sub: 'Analytics', test: /analytics|attribution|conversion-tracking|utm-|revops|audience-|social-listening|social-proof/ },
  { cat: 'Dados e IA', sub: 'Analise', test: /(^|:)analyze$|statistical-analysis|explore-data|validate-data|pandas-pro|spark-engineer|data-context|analytics-readout/ },
  { cat: 'Dados e IA', sub: 'Consultas e SQL', test: /sql-queries|write-query|sql-pro|postgres/ },
  { cat: 'Dados e IA', sub: 'Notebooks', test: /notebooklm|notebook/ },
  { cat: 'Dados e IA', sub: 'IA e modelos', test: /rag-architect|ml-pipeline|fine-tuning|prompt-engineer|ai-inventory|ai-brain|claude-api|goal-prompt|prompt-visual/ },
  { cat: 'Ferramentas criativas', sub: 'Adobe', test: /adobe/ },
  { cat: 'Ferramentas criativas', sub: 'Canva', test: /canva/ },
  { cat: 'Ferramentas criativas', sub: 'Figma', test: /figma/ },
  { cat: 'Ferramentas criativas', sub: 'Miro', test: /miro/ },
  { cat: 'Ferramentas criativas', sub: 'Video', test: /hyperframes|(^|:)video|talking-head|slideshow|music-to-video|faceless|frame-para-seedance|quick-cut|embedded-captions/ },
  { cat: 'Documentos', sub: 'Office e PDF', test: /docx|pptx|xlsx|(^|:)pdf|anyexcel|anypdf|anypptx|anydocx|markdown_to_pdf|(^|:)slides|google-workspace/ },
  { cat: 'Documentos', sub: 'Escrita e explicacao', test: /writing|open-sourcing|code-documenter|understand-|(^|:)docs$|(^|:)learn$|lingo|fiction|caveman|remove-deadcode/ },
  { cat: 'Documentos', sub: 'Pesquisa', test: /deep-research|content-research|customer-research|competitor|positioning-audit|market/ },
  { cat: 'Fluxo de trabalho', sub: 'Git e PR', test: /gh-cli|git-cleanup|work-with-pr|github-triage|get-unpublished|pr-improver|(^|:)ship|(^|:)steward|(^|:)publish/ },
  { cat: 'Fluxo de trabalho', sub: 'Revisao de codigo', test: /code-review|code-improver|pre-publish-review|second-opinion|(^|:)simplify|reviewer|skill-improver|validate-patch/ },
  { cat: 'Fluxo de trabalho', sub: 'Claude Code', test: /plugin-authoring|update-config|keybindings|claude-api|workflow-authoring|claude-in-chrome|anthropic-skills|chrome-mcp|skill-creator|cowork-plugin|discover-plugins|init-project|ruflo-doctor|ruflo-status|console-theme|(^|:)loop$|(^|:)schedule$|(^|:)init$|(^|:)watch$|import-memory|morning|built-in-browser|computer-use/ },
  { cat: 'Fluxo de trabalho', sub: 'Automacao e agentes', test: /ruflo|workflow|(^|:)agentic|hyperplan|antigravity|witness|let-fate/ },
  { cat: 'Negocio', sub: 'Financeiro', test: /cfo-financeiro|painel-compras|pricing/ },
  { cat: 'Negocio', sub: 'Projetos proprios', test: /rango-dev|culture-index|interpreting-culture/ },
]

/** Todos os topicos que casam com o nome: a mesma funcao do plugin. */
export const guess = (plugin, name) => {
  const hay = ((plugin || '') + ':' + name).toLowerCase()

  return TOPICS.filter(t => t.test.test(hay)).map(t => t.cat + '/' + t.sub)
}
