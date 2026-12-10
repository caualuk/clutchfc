# Fontes de dados de CS2: Fase 1 (viabilidade)

Investigação de 2026-12-08. Para cada fonte há duas origens de informação, registradas separadamente:
- **Documentação:** o que a página de termos ou de preços diz.
- **Teste:** o que observamos ao acessar a fonte.

Regra geral do projeto: só coletamos onde o acesso automatizado é permitido. Não contornamos Cloudflare, CAPTCHA, `robots.txt`, autenticação nem limites de taxa.

## Matriz comparativa

| Fonte | Rankings | Jogadores | Stats individuais | Partidas/resultados | Mapas/rounds | Campeonatos | Acesso permitido | Custo |
|---|---|---|---|---|---|---|---|---|
| **Valve Regional Standings** (GitHub) | ✅ oficial | escalação do ranking | ❌ | partidas que contam pro ranking (detalhes) | ❌ | ❌ | ✅ repositório público | grátis |
| **PandaScore**: plano gratuito | ❌ | ✅ nome, foto, país | ❌ | ✅ agenda e série (resultados: ver nota) | ❌ | ✅ | ✅ API com token | grátis, 1.000 req/h |
| **PandaScore**: Historical | ❌ | ✅ | ✅ por jogo | ✅ | ✅ por jogo | ✅ | ✅ API com token | a partir de €400/mês por jogo |
| **PandaScore**: Live/Pro | ❌ | ✅ | ✅ ao vivo | ✅ ao vivo | ✅ round a round | ✅ | ✅ WebSocket | a partir de €1.000/mês por jogo |
| **FACEIT Data API** | ranking da FACEIT (não é pro) | ✅ jogadores FACEIT | ✅ por partida (kills, mortes, ADR, HS etc.) | ✅ partidas jogadas na FACEIT (ECL, ESEA, hubs) | ✅ por mapa | ✅ championships | ✅ API com chave | grátis (chave no Developer Portal) |
| **LiquipediaDB (LPDB) API** | ❌ | ✅ | ❌ (sem kills) | ✅ | ✅ mapas e halves | ✅ completo | ✅ API com chave, **mediante pedido aprovado** | planos (preço no painel) |
| **Liquipedia MediaWiki API** | — | — | — | — | — | — | ⚠️ só para edição: "*Use of the API for non-editing purposes is not supported*" | — |
| **HLTV** | ✅ | ✅ | ✅ (Rating proprietário) | ✅ | ✅ | ✅ | ❌ Cloudflare (403 nos testes); termos proíbem coleta | — |
| **Esports Charts** | ❌ | ❌ | ❌ | ❌ (é audiência) | ❌ | parcial | ❌ Cloudflare (403); API comercial | pago |
| **bo3.gg** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ `robots.txt`: `Disallow: /api/` e páginas de partida | — |
| **DRAFT5** (Gamers Club) | ❌ | ✅ | ✅ por mapa (K/A/D, HS, ADR, KAST, rating, entry, flash assists) | ✅ | ✅ | ✅ | ✅ **autorizado pelo DRAFT5 por e-mail** (2026-12-10); `robots.txt` libera tudo | grátis |
| **GRID** | — | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ por contrato | comercial sob consulta; **não há plano aberto** |
| **VLR.gg** | — | — | — | — | — | — | — | não cobre CS2 (é Valorant) |
| **Datasets do Kaggle (HLTV)** | — | — | — | — | — | — | ❌ normalmente raspados da HLTV; licença de origem incompatível | — |

## Detalhe por fonte

### 1. Valve Regional Standings
- **URL:** https://github.com/ValveSoftware/counter-strike_regional_standings
- **Dados:** ranking oficial da Valve usado para convites a Majors.
  - `live/<ano>/standings_{global,europe,americas,asia}_<data>.md`: posição, pontos, nome do time e escalação.
  - `details/<data>/…md`: detalhamento por time, incluindo partidas e fatores do modelo.
  - `data/matchdata_sample_*.json`: amostra do formato de partidas.
- **Acesso:** Git ou HTTPS raw (`raw.githubusercontent.com`) e API do GitHub. Teste: HTTP 200 sem autenticação.
- **Atualização:** mensal. Teste: 6 arquivos globais em 2026, de jul a dez, mais 2026-12-07.
- **Limitações:** escalação só por nickname (sem ID). Não traz estatísticas individuais. A API do GitHub sem token permite 60 requisições/h (usar `git clone/pull` ou raw).
- **Autenticação:** não.
- **Reuso:** o repositório não tem arquivo LICENSE. São dados publicados pela Valve para consulta pública. Citar a fonte e não redistribuir os arquivos brutos como se fossem nossos. **Pendente:** confirmar a licença com a Valve antes de uso comercial.

### 2. PandaScore
- **URL:** https://developers.pandascore.co · preços em https://pandascore.co/pricing
- **Plano gratuito:**
  - **Documentação:** "Schedules, Results & Context Data", 1.000 requisições/h. Os itens listados são calendário, dados pré-jogo, times, jogadores e campeonatos. A página diz que resultados pós-jogo ficam no plano Historical, e a lista de jogos gratuitos não cita CS2 explicitamente.
  - **Teste:** o projeto Clutch FC já recebe partidas `past` com `results` (placar da série) usando um token gratuito.
  - **Conclusão:** placar de série funciona no plano gratuito, mas a documentação é ambígua. Tratar como "pode mudar".
- **Historical (€400/mês por jogo):** dados detalhados por jogo e estatísticas históricas de jogadores, 10.000 requisições/h.
- **Live (€1.000+/mês):** WebSocket com dados sincronizados ao stream e lance a lance (Pro).
- **Restrição:** planos de estatística não podem ser usados para apostas.
- **Autenticação:** token Bearer.

### 3. FACEIT Data API
- **URL:** https://docs.faceit.com/docs/data-api/ · base `https://open.faceit.com/data/v4/`
- **Dados:** "*all publicly available information on faceit.com*".
  - Partidas e estatísticas por partida e por jogador.
  - Jogadores (detalhes, estatísticas, histórico).
  - Times, championships (partidas e resultados), hubs, leaderboards e rankings.
  - Game id `cs2`.
- **Cobertura profissional:** só o que é jogado nos servidores da FACEIT, como ESL Challenger League e ESEA. Majors, BLAST, IEM e PGL não são jogados lá.
- **Acesso:** chave criada no App Studio do Developer Portal, enviada como `Authorization: Bearer`. Teste: sem chave, retorna 403 "not authorized", como esperado.
- **Limites:** não publicados numericamente. Tratar o HTTP 429 com backoff.
- **Reuso:** a especificação diz "Property of FACEIT LTD". **Pendente:** ler os termos do Developer Portal ao criar a chave.

### 4. Liquipedia
- **Termos:** https://liquipedia.net/api-terms-of-use
- **MediaWiki API:**
  - Os termos a reservam para edição ("*non-editing purposes is not supported*").
  - Proíbem acesso automatizado ao HTML gerado.
  - Limites: 1 requisição a cada 2 s e 1 `parse` a cada 30 s. User-Agent com contato.
- **LiquipediaDB API:** é o canal oficial para dados, com chave, "*upon approved request*". Planos e limites ficam no painel.
- **Licença do conteúdo:** CC-BY-SA 3.0, com atribuição obrigatória. Imagens têm licenças próprias: a maioria das fotos de jogadores é "permission", cedida só à Liquipedia, então não podem ser reutilizadas.
- **Decisão:** este projeto usa a Liquipedia **apenas via LPDB API**, depois de aprovada. Até lá, o conector fica desativado.

> **Impacto no Clutch FC (app atual):** a integração feita antes neste repositório (`src/server/liquipedia.ts`) usa a MediaWiki API para leitura e `action=parse`, que gera HTML, em `Liquipedia:Matches`. Pelos termos atuais, isso **não está em conformidade**. Isso precisa ser migrado para a LPDB API ou desligado (`LIQUIPEDIA_DISABLED=true`).

### 5. HLTV
- **Teste:** HTTP 403 com desafio do Cloudflare ("Just a moment…") em todas as URLs, inclusive `robots.txt` e `/terms`.
- **Decisão:** não coletar. O conector `hltv/` existe na arquitetura apenas como **adaptador desativado**, que registra o 403 e marca a fonte como indisponível sem tentar de novo. A HLTV serve só de **referência de modelo de dados**: nomes de campos e métricas como KPR, DPR e ADR.
- **Rating:** é uma fórmula proprietária da HLTV. Métricas próprias calculadas por nós terão nome próprio. Nada será chamado de "HLTV Rating".

### 6. Esports Charts · bo3.gg · GRID · VLR.gg · Kaggle
- **Esports Charts:** 403 (Cloudflare) e foco em audiência. Fora.
- **bo3.gg:** o `robots.txt` proíbe `/api/` e as páginas de partida. Fora.
- **GRID:** só há planos comerciais sob consulta. Fica como conector futuro, se houver contrato.
- **VLR.gg:** é de Valorant. Fora.
- **Kaggle:** datasets derivados de raspagem da HLTV. Fora.

## O que dá para obter de forma legítima hoje

| Necessidade | Fonte viável | Situação |
|---|---|---|
| Ranking mundial e regional + histórico | Valve Regional Standings | ✅ disponível já |
| Agenda, partidas, placar de série, times, jogadores (foto/país) | PandaScore gratuito | ✅ com token gratuito |
| Mapas, halves, chaveamentos, campeonatos completos | LPDB API | ⏳ requer pedido aprovado |
| Estatísticas individuais (kills, ADR, HS, K/D…) | FACEIT Data API (partidas FACEIT) | ⏳ requer chave gratuita |
| Estatísticas individuais de tier S (Major, BLAST, IEM) | PandaScore Historical/Live ou GRID | 💰 pago |
| KAST, Impact, Rating, first kills de tier S | Fontes pagas, ou parsing de demos se houver fonte autorizada | 💰 / ⏳ |

**Consequência:** sem fontes pagas, a plataforma terá estatísticas individuais completas para o circuito da FACEIT, e ranking, partidas e resultados para todo o resto. Os campos sem fonte ficam `NULL` com o motivo registrado. Não serão estimados nem inventados.

## DRAFT5: rounds e stats reais por jogador (em uso)

- **Autorização:** o dono do projeto recebeu do DRAFT5, por e-mail, liberação para a coleta (2026-12-10). Sem essa liberação os termos de uso (Gamers Club) proibiriam reproduzir o conteúdo. Se ela for revogada, desligue com `DRAFT5_SCRAPER=off`.
- **De onde vem:** a API pública que o próprio site usa (`api.draft5.gg`):
  - `GET /matches?amount=60&page=1&finished=0|1`: partidas ao vivo/próximas e encerradas, com o `pandaScoreId` de cada uma (índice PandaScore → DRAFT5).
  - `GET /matches/{id}`: inclui `pandaScoreMatchBody`, o corpo da partida nos **planos pagos da PandaScore** que o DRAFT5 assina. Traz, por mapa, `rounds_score`, o round a round (`rounds`, com vencedor e lado CT/TR) e as stats de cada jogador (kills, assists, deaths, headshots, ADR, KAST, rating, first kills, flash assists).
- **O que usamos e o que não usamos:** usamos só o corpo estruturado da PandaScore. Os campos digitados pela redação do DRAFT5 (placar da série e placar por mapa) **não** são usados, porque podem errar. Exemplo encontrado na comparação: magic x INFINITE aparece 2-1 no DRAFT5, mas os mapas (13-8, 13-9) e a PandaScore dizem 2-0.
- **Cruzamento:** ids de partida, jogador e time são os da PandaScore, então o cruzamento é exato, sem comparar nomes. Os lados (time A/B) são recalculados para cada fonte, porque a ordem dos times pode mudar.
- **Conferência entre fontes:** a cada leitura comparamos a série da API grátis da PandaScore com a do corpo vindo do DRAFT5. Vale a leitura mais avançada. Se as duas estão no mesmo ponto e discordam, vale a API direta e a divergência fica registrada (`conflict`). Na tela Partidas, os rounds só aparecem quando a série bate (selo "conferido").
- **Frequência:** o DRAFT5 sincroniza o corpo da PandaScore a cada ~5 min (medido: `pandaScoreSyncDate` 20:15:02 → 20:20:02). Lemos cada partida em andamento no máximo a cada 45 s. Partida encerrada é lida uma única vez e guardada no banco (`real_stats`).
- **Comparação feita em 2026-12-10:** 54 partidas encerradas com id nas duas fontes. A série bateu em 53; a única diferença real foi o placar digitado à mão do DRAFT5 (magic x INFINITE), e o corpo estruturado bateu com a PandaScore.
- **Cobertura:** campeonatos principais (Majors, ESL Challenger, CCT). Torneios menores (ex.: Asia Cup) não são cobertos: nesses o scoreboard mostra o aviso de partida não coberta.
- **Coleta educada:** uma requisição por vez, com pelo menos 1,5 s entre elas, e User-Agent identificado.
- **Código:** `src/server/draft5.ts`, `src/server/live.ts` (rodada), `src/server/esports.ts` (tela Partidas), rota `GET /api/esports/match/{idPandaScore}/stats`, componente `RealScoreboard`.
