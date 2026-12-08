# Clutch FC: fantasy de CS2

Plataforma no estilo Cartola FC para Counter-Strike 2. O técnico monta um time de 5 jogadores, escolhe o capitão e pontua com o resultado **real** das partidas: rounds, halves, mapas e séries.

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
- **Rounds:** o lance a lance (kills por jogador) e o placar de rounds exigem os planos pagos. No plano gratuito, a pontuação usa o resultado real de mapas e séries (ver *Ao vivo real*).

## Fontes de dados

O app usa só fontes com acesso autorizado. A pesquisa completa (termos, limites, custos e o que cada fonte cobre) está em [`docs/SOURCES.md`](docs/SOURCES.md).

- **Não usadas:** a HLTV, a Esports Charts, a CyberScore e a EscoreNews bloqueiam acesso automatizado com o Cloudflare. A bo3.gg, a GoSuGamers, a Strafe e a eGamersWorld proíbem a API no `robots.txt`.
- **Liquipedia:** os termos reservam a API MediaWiki para edição. O acesso a dados passa pela LiquipediaDB API, que exige pedido aprovado, por isso ela não é usada.
- **Conferência manual:** `node --env-file=.env.local scripts/live-check.mjs` mostra o que a PandaScore informa sobre as partidas ao vivo. Compare com qualquer site aberto no navegador.

## Ao vivo real (sem simulação)

A rodada usa **só partidas reais** que ainda não começaram, entre times do catálogo, dentro de 24 h a partir do primeiro jogo. Não existe mais confronto simulado. Se não houver jogo marcado, a rodada espera e verifica as fontes a cada 10 min.

- **Mercado:** fecha no horário do primeiro jogo da rodada.
- **Ao vivo:** o servidor consulta a PandaScore a cada `LIVE_POLL_SECONDS` (60 s por padrão) e busca o status da série, o placar de mapas e o vencedor de cada mapa. O plano gratuito **não informa rounds** nem estatísticas por jogador. Por isso, os scouts de round e half só pontuam se a fonte passar a informá-los, em planos pagos.
- **Pontos (iguais para todo o time, inclusive o coach; o capitão vale 1,5x):**

| Scout | Pontos |
|---|---|
| Round vencido | +0,3 |
| Round perdido | −0,1 |
| Half vencido | +1 |
| Mapa vencido | +3 |
| Mapa perdido | −1 |
| Série vencida | +4 |
| Zebra (odd ≥ 2,20) | +3 |

  As fontes gratuitas não têm kills/mortes por jogador, por isso a pontuação é a do time. Quem não joga na rodada não pontua e não varia de preço.
- **Fim da rodada:** acontece quando todos os jogos terminam. Um jogo que começou e ficou 14 h sem dados é anulado (adiado/cancelado) e não pontua.

## Backend (src/server)

| Arquivo | O que faz |
|---|---|
| `db.ts` | SQLite: usuários, sessões, times, histórico de pontos por jogador e estado do mundo |
| `auth.ts` | Senhas com `scrypt` e sessão em cookie `httpOnly` (30 dias) |
| `engine.ts` | Motor das rodadas (singleton). Ciclo: **mercado aberto** até o horário do 1º jogo real → **ao vivo** (lê as fontes a cada `LIVE_POLL_SECONDS`) → **encerrado** quando todos os jogos terminam, com valorização e soma de pontos → nova rodada com os próximos jogos reais. Inclui 11 bots na liga. |
| `live.ts` | Estado real das partidas da rodada (PandaScore): série, mapas e vencedores, e os lances do feed |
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
| `POST /api/round` | Controles manuais: fechar o mercado já e encerrar a rodada (o que não terminou fica sem resultado). Desligue com `ALLOW_DEMO_CONTROLS=false`. |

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
