/**
 * As regras que classificam de graca, no mesmo instante em que o painel abre.
 *
 * O topico e a string "Categoria/Subcategoria" ja legivel: as regras daqui e o que
 * o modelo escreve vivem no mesmo espaco, entao as telas nao precisam saber de
 * onde veio cada topico, e o modelo pode criar categorias que nao estao aqui.
 */

export type Topic = { cat: string; sub: string; test: RegExp }

/** Cor por categoria. Uma que o modelo inventou cai no cinza. */
const CORES = new Map<string, string>([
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

export const colorOf = (cat: string) => CORES.get(cat) ?? 'gray'

const t = (cat: string, sub: string, test: RegExp): Topic => ({ cat, sub, test })

export const TOPICS: readonly Topic[] = [
  t('Desenvolvimento', 'Front-end', /react-expert|nextjs|vue-expert|nuxt|angular|javascript-pro|typescript-pro|frontend-design|design-taste-frontend|premium-frontend|minimalist-ui|industrial-brutalist|shadcn|ui-styling|tailwind|expo-dom|expo-web/),
  t('Desenvolvimento', 'Back-end', /nestjs|django|flask|fastapi|laravel|rails|spring-boot|dotnet|golang-pro|php-pro|python-pro|csharp|java-architect|websocket|graphql|api-designer|microservices|wordpress|shopify|salesforce/),
  t('Desenvolvimento', 'Full-stack', /fullstack-guardian|feature-forge|spec-miner/),
  t('Desenvolvimento', 'Mobile', /expo-|eas-|react-native|flutter|swift|kotlin|android-widget|iphone-widget|mobile-app-ui|app-clip|roku|brownfield/),
  t('Desenvolvimento', 'Banco de dados', /postgres|sql-pro|database-optimizer|supabase|firebase-expert|prisma/),
  t('Desenvolvimento', 'DevOps e infra', /devops-engineer|kubernetes|terraform|cloud-architect|sre-engineer|monitoring|chaos-engineer|devcontainer|eas-hosting|eas-workflows/),
  t('Desenvolvimento', 'Linguagens', /rust-engineer|cpp-pro|modern-cpp|modern-python|golang-pro|csharp-developer|php-pro|python-pro|typescript-pro|javascript-pro|kotlin-specialist|swift-expert|embedded|cli-developer|game-developer/),
  t('Desenvolvimento', 'Testes', /test-master|playwright|mutation-testing|property-based|testing-handbook|harness-writing|coverage-analysis|codex-qa|opencode-qa|expo-skill-eval/),
  t('Desenvolvimento', 'Arquitetura', /architecture-designer|microservices|legacy-modernizer|cloud-architect|mcp-developer|hyperplan|project-structure|api-designer/),
  t('Design', 'UI e UX', /ui-ux-pro|mobile-app-ui|minimalist-ui|shadcn|material|frontend-design|premium-frontend|industrial-brutalist|stitch|native-ui|expo-ui|swiftui|design-system|design-taste/),
  t('Design', 'Estilos visuais', /brutalism|glassmorphism|neumorphism|claymorphism|skeumorphism|neobrutalism|minimal|retro|vintage|neon|gradient|geometric|futuristic|cosmic|dithered|doodle|riso|paper|sketch|bento|colorful|vibrant|terracotta|cafe|matrix|pacman|sega|tetris|flat|mono|bold|clean|sleek|refined|premium|professional|corporate|enterprise|editorial|artistic|creative|expressive|dramatic|immersive|spacious|friendly|fantasy|industrial|contemporary|modern|impeccable|pulse|levels|square|perspective|power|agentic|banner-design/),
  t('Design', 'Modelagem 3D', /r3f-best|three-best|figma-3d|perspective|immersive|cosmic|figma-shaders/),
  t('Design', 'Motion e animacao', /gsap|hyperframes|motion-graphics|implement-motion|use-motion|remotion|animate/),
  t('Design', 'Visualizacao de dados', /dataviz|graphify|create-viz|data-visualization|build-dashboard|generate-diagram|diagramming/),
  t('Design', 'Branding', /brand|design-system|banner-design|extract_brand|positioning/),
  t('Seguranca', 'Auditoria de codigo', /claude-security|owasp|audit|zeroize|(^|:|-)c-review|rust-review|trailmark|insecure-defaults|sharp-edges|entry-point|agentic-actions|supply-chain|dimensional-analysis|code-maturity|security-research|security-review|attack-surface|tech-debt-audit|ponytail-audit/),
  t('Seguranca', 'Fuzzing', /aflpp|libfuzzer|libafl|cargo-fuzz|atheris|ruzzy|ossfuzz|fuzzing|harness-writing|wycheproof/),
  t('Seguranca', 'Scanners', /semgrep|codeql|static-analysis|snyk|yara|firebase-apk|burpsuite|scan-apk|secret_scan|iac/),
  t('Seguranca', 'Contratos e blockchain', /building-secure-contracts|algorand|cairo|cosmos|solana|substrate|ton-vulnerability|token-integration|evm/),
  t('Seguranca', 'Triagem de achados', /fp-check|vulnerability-triage|cvss|differential-review|variant-analysis|regression-hunt|patching-bugs|post-patch|brocards|spec-to-code/),
  t('Seguranca', 'Criptografia', /constant-time|zeroize|crypto-protocol|proverif|writing-lean-proofs|dwarf-expert/),
  t('Marketing', 'Social media', /instagram-skills|postiz|(^|:)social|(^|:)ig-|x-thread|linkedin|reel|carousel|story-sequencer|hashtag|community-|influencer|ugc-|collab-outreach|creator-outreach|bio-profile/),
  t('Marketing', 'Conteudo e copy', /content-|copywriting|copy-editing|storytelling|hook-|viral|caption|on-screen-text|cta-writer|dm-script|comment-|series-planner|trend-spotter/),
  t('Marketing', 'SEO', /(^|:)seo|schema|site-architecture|programmatic-seo|link-building|directory-submissions|(^|:)aso|ai-seo|free-tools/),
  t('Marketing', 'Ads e conversao', /(^|:)ads|ad-creative|paid-social|ab-testing|ab-hook|(^|:)cro|paywalls|popups|offers|pricing|launch|referrals/),
  t('Marketing', 'E-mail e ciclo de vida', /(^|:)emails|cold-email|(^|:)sms|lead-magnets|onboarding|signup|churn|prospecting|sales-enablement/),
  t('Marketing', 'Analytics', /analytics|attribution|conversion-tracking|utm-|revops|audience-|social-listening|social-proof/),
  t('Dados e IA', 'Analise', /(^|:)analyze$|statistical-analysis|explore-data|validate-data|pandas-pro|spark-engineer|data-context|analytics-readout/),
  t('Dados e IA', 'Consultas e SQL', /sql-queries|write-query|sql-pro|postgres/),
  t('Dados e IA', 'Notebooks', /notebooklm|notebook/),
  t('Dados e IA', 'IA e modelos', /rag-architect|ml-pipeline|fine-tuning|prompt-engineer|ai-inventory|ai-brain|claude-api|goal-prompt|prompt-visual/),
  t('Ferramentas criativas', 'Adobe', /adobe/),
  t('Ferramentas criativas', 'Canva', /canva/),
  t('Ferramentas criativas', 'Figma', /figma/),
  t('Ferramentas criativas', 'Miro', /miro/),
  t('Ferramentas criativas', 'Video', /hyperframes|(^|:)video|talking-head|slideshow|music-to-video|faceless|frame-para-seedance|quick-cut|embedded-captions/),
  t('Documentos', 'Office e PDF', /docx|pptx|xlsx|(^|:)pdf|anyexcel|anypdf|anypptx|anydocx|markdown_to_pdf|(^|:)slides|google-workspace/),
  t('Documentos', 'Escrita e explicacao', /writing|open-sourcing|code-documenter|understand-|(^|:)docs$|(^|:)learn$|lingo|fiction|caveman|remove-deadcode/),
  t('Documentos', 'Pesquisa', /deep-research|content-research|customer-research|competitor|positioning-audit|market/),
  t('Fluxo de trabalho', 'Git e PR', /gh-cli|git-cleanup|work-with-pr|github-triage|get-unpublished|pr-improver|(^|:)ship|(^|:)steward|(^|:)publish/),
  t('Fluxo de trabalho', 'Revisao de codigo', /code-review|code-improver|pre-publish-review|second-opinion|(^|:)simplify|reviewer|skill-improver|validate-patch/),
  t('Fluxo de trabalho', 'Claude Code', /plugin-authoring|update-config|keybindings|claude-api|workflow-authoring|claude-in-chrome|anthropic-skills|chrome-mcp|skill-creator|cowork-plugin|discover-plugins|init-project|ruflo-doctor|ruflo-status|console-theme|(^|:)loop$|(^|:)schedule$|(^|:)init$|(^|:)watch$|import-memory|morning|built-in-browser|computer-use/),
  t('Fluxo de trabalho', 'Automacao e agentes', /ruflo|workflow|(^|:)agentic|hyperplan|antigravity|witness|let-fate/),
  t('Negocio', 'Financeiro', /cfo-financeiro|painel-compras|pricing/),
  t('Negocio', 'Projetos proprios', /rango-dev|culture-index|interpreting-culture/),
]
