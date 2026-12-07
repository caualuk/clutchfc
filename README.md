# Clutch FC: fantasy de CS2

Plataforma no estilo Cartola FC para Counter-Strike 2. O técnico monta um time de 5 jogadores, escolhe o capitão e pontua round a round.

**Stack:** **Next.js 16 (App Router)** no front e um **backend Node.js** que roda no próprio servidor do Next:
- rotas de API em runtime Node
- SQLite nativo do Node (`node:sqlite`)
- Server-Sent Events para o tempo real

O visual usa Tailwind v4, GSAP, ScrollTrigger, Lenis, Motion e Three.js (React Three Fiber e drei).

## Rodando

```bash
npm install
cp .env.example .env.local   # opcional: PANDASCORE_TOKEN para dados reais
npm run dev                  # http://localhost:3000
# produção
npm run build && npm start
```

Requer **Node 22.13+**, por causa do `node:sqlite`. O banco é criado automaticamente em `data/clutchfc.db`.

## Dados reais de CS2: PandaScore

Com `PANDASCORE_TOKEN` configurado, o servidor consome a [PandaScore](https://developers.pandascore.co) e traz:
- **partidas** ao vivo, próximas e passadas
- **campeonatos** em andamento e futuros, com premiação, tier e times
- **times** com logo e **jogadores** com foto e nacionalidade

O token é gratuito em app.pandascore.co.

Os confrontos reais mais próximos viram as **partidas da rodada** e os elencos deles formam o **mercado**. A força de cada time vem do aproveitamento recente e do tier do campeonato, e é dela que saem preço, média e odd de cada jogador.

**Limitações da API gratuita:**
- **Funções:** a PandaScore não informa a função dos jogadores de CS, então a função é estimada e aparece marcada na interface.
- **Coach:** a API não lista técnicos, então o "coach" representa a comissão técnica do time.
- **Estatísticas:** estatísticas por jogador (`/csgo/players/{id}/stats`) exigem o plano **Historical**. Sem ele, o painel do jogador mostra o desempenho fantasy calculado pela plataforma.
- **Rounds:** o lance a lance dos rounds exige os planos Live, por isso a pontuação ao vivo é simulada no servidor.

**Sem token, ou se a API falhar,** tudo funciona com o catálogo fictício embutido.

## Backend (src/server)

| Arquivo | O que faz |
|---|---|
| `db.ts` | SQLite: usuários, sessões, times, histórico de pontos por jogador e estado do mundo |
| `auth.ts` | Senhas com `scrypt` e sessão em cookie `httpOnly` (30 dias) |
| `engine.ts` | Motor das rodadas (singleton). Ciclo: **mercado aberto** (`MARKET_OPEN_SECONDS`) → **ao vivo** (1 round a cada 2,2s ÷ velocidade) → **encerrado**, com valorização e soma de pontos → nova rodada com catálogo atualizado. Inclui 11 bots na liga. |
| `catalog.ts` | Converte a PandaScore para times e jogadores do fantasy (ou usa a demonstração) |
| `esports.ts` | Partidas, campeonatos e estatísticas para a tela Partidas e para a landing |
| `pandascore.ts` | Cliente HTTP com cache em memória |

## API

| Rota | Descrição |
|---|---|
| `POST /api/auth/signup`, `/login`, `/logout`, `/guest` | Autenticação (convidado cria uma conta temporária) |
| `GET /api/me` | Usuário e time |
| `POST /api/team` | `formation`, `buy`, `sell`, `captain`, `autofill`, validados no servidor e só com mercado aberto |
| `GET /api/world` | Estado público da rodada |
| `GET /api/stream` | **SSE**: eventos `world` (mudança de fase) e `tick` (placar, pontos e lances) |
| `GET /api/league` | Ranking geral com parciais ao vivo |
| `GET /api/catalog` | Times e jogadores da rodada |
| `GET /api/esports` | Partidas e campeonatos (PandaScore ou demonstração) |
| `GET /api/players/[id]` | Histórico fantasy e estatísticas reais do jogador |
| `POST /api/round` | Controles de demonstração: iniciar, encerrar e velocidade. Desligue com `ALLOW_DEMO_CONTROLS=false`. |

## Telas
- **`/`:** landing com foco em aprendizado:
  1. hero 3D ao vivo
  2. tutorial interativo em 4 passos, com a cena 3D mudando a cada passo
  3. glossário de funções
  4. partidas reais do circuito
  5. simulador de pontos
  6. quiz
  7. FAQ
- **`/login` e `/cadastro`:** autenticação real.
- **`/app`:** área protegida no servidor:
  - Início
  - Escalação, com mapa 2D ou 3D
  - Mercado, com painel de desempenho do jogador
  - Ao vivo
  - Partidas & campeonatos
  - Ligas, com pódio 3D

## 3D (src/three)
- **Modelos:** mapa tático, tokens de jogador (com foto real quando há), C4, smoke, moeda CL$ e troféu. Tudo é gerado em código.
- **Rótulos:** `Label.tsx` substitui o `<Html>` do drei, que dava erro ao desmontar no React 19.
- **Desempenho:** o canvas só monta no cliente e pausa quando sai da tela.

## Design
O arquivo FigCraft fica em `design/clutchfc.figcraft`, com os PNGs exportados ao lado.
