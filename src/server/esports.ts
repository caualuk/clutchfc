import 'server-only'
import { PLAYERS, playerById, TEAMS } from '@/data/game'
import type { EsportsFeed, EsportsMatch, EsportsMatchDetail, EsportsTeam, EsportsTournament } from '@/data/types'
import { kvGet, kvSet } from './db'
import { matchBody, mergeBody } from './draft5'
import { hasPandaScore, ps, recentRange, type PSMatch, type PSTeam, type PSTournament } from './pandascore'

const mapTeam = (t: PSTeam | undefined): EsportsTeam | null => (t ? { id: t.id, name: t.name, acronym: t.acronym, logo: t.image_url } : null)

/** placar de rounds de cada mapa, na ordem dos times da partida */
function mapsOf(m: PSMatch, body: PSMatch): EsportsMatch['maps'] {
  const [a, b] = [m.opponents[0]?.opponent.id, m.opponents[1]?.opponent.id]
  return [...(body.games ?? [])]
    .sort((x, y) => x.position - y.position)
    .map((g) => {
      const r = (id?: number) => g.rounds_score?.find((x) => x.team_id === id)?.score ?? 0
      const status = g.status === 'finished' || g.finished ? 'finished' : g.status === 'running' ? 'running' : 'not_started'
      return { name: g.map?.name ?? `Mapa ${g.position}`, a: r(a), b: r(b), status } as const
    })
}

/** mesma série nas duas leituras? (comparação por time, independe da ordem) */
const sameSeries = (x: PSMatch, y: PSMatch) => x.results.every((r) => y.results.find((s) => s.team_id === r.team_id)?.score === r.score)

/**
 * Partidas em andamento com o placar de rounds do DRAFT5, conferido com a PandaScore.
 * verified=true quando as duas fontes batem no placar da série.
 */
async function withRounds(list: PSMatch[]): Promise<EsportsMatch[]> {
  return Promise.all(
    list.map(async (m) => {
      const base = mapMatch(m)
      const got = await matchBody(m.id).catch(() => null)
      if (!got?.body) return base
      const same = sameSeries(m, got.body)
      const total = (x: PSMatch) => x.results.reduce((s, r) => s + r.score, 0)
      // mesmo ponto da série com placares diferentes: fontes divergem, nada de rounds
      if (!same && total(m) === total(got.body)) return { ...base, verified: false }
      // DRAFT5 sincroniza a cada ~5 min: junta mapa a mapa com a leitura grátis (mais rápida)
      return { ...base, maps: mapsOf(m, mergeBody(m, got.body)), verified: same || undefined }
    }),
  )
}

function mapMatch(m: PSMatch): EsportsMatch {
  const [a, b] = [m.opponents[0]?.opponent, m.opponents[1]?.opponent]
  const score = (t?: PSTeam) => (t ? (m.results.find((r) => r.team_id === t.id)?.score ?? 0) : 0)
  const stream = m.streams_list?.find((s) => s.main)?.raw_url ?? m.streams_list?.[0]?.raw_url ?? null
  return {
    id: m.id,
    name: m.name,
    status: m.status,
    beginAt: m.begin_at ?? m.scheduled_at,
    bestOf: m.number_of_games,
    teams: [mapTeam(a), mapTeam(b)],
    score: [score(a), score(b)],
    winnerId: m.winner_id,
    league: m.league?.name ?? '',
    leagueLogo: m.league?.image_url ?? null,
    tournament: m.tournament?.name ?? '',
    serie: m.serie?.full_name ?? m.serie?.name ?? '',
    stream,
    source: 'pandascore',
  }
}

/** cotação aproximada para comparar premiações em moedas diferentes */
const USD_RATE: Record<string, number> = {
  'united states dollar': 1, euro: 1.08, 'british pound': 1.27, 'brazilian real': 0.18, 'russian ruble': 0.011,
  'chinese yuan': 0.14, 'polish zloty': 0.25, 'australian dollar': 0.66, 'canadian dollar': 0.73, 'swedish krona': 0.095,
  'danish krone': 0.145, 'turkish lira': 0.03, 'ukrainian hryvnia': 0.024, 'kazakhstani tenge': 0.002, 'indian rupee': 0.012,
  'japanese yen': 0.0067, 'south korean won': 0.00072, 'mongolian tugrik': 0.0003, 'argentine peso': 0.001,
}

/** "10,000 United States Dollar" → 10000 (em dólar) */
export function prizeToUsd(prize: string | null): number | null {
  if (!prize) return null
  const m = prize.trim().match(/^([\d.,\s]+)\s*(.*)$/)
  if (!m) return null
  const amount = Number(m[1].replace(/[^\d]/g, ''))
  if (!amount) return null
  return amount * (USD_RATE[m[2].trim().toLowerCase()] ?? 1)
}

/** só Counter-Strike (a PandaScore usa o slug "cs-go" também para o CS2) */
const isCS = (x: { videogame?: { slug: string } | null }) => !x.videogame || ['cs-go', 'cs-2', 'cs2', 'counter-strike'].includes(x.videogame.slug)

function mapTournament(t: PSTournament, status: EsportsTournament['status']): EsportsTournament {
  return {
    id: t.id,
    name: t.name,
    league: t.league?.name ?? '',
    leagueLogo: t.league?.image_url ?? null,
    serie: t.serie?.full_name ?? '',
    tier: t.tier,
    prizepool: t.prizepool,
    prizeUsd: prizeToUsd(t.prizepool),
    beginAt: t.begin_at,
    endAt: t.end_at,
    teams: (t.teams ?? []).map((x) => mapTeam(x)!),
    status,
  }
}

/** calendário de demonstração gerado a partir do catálogo fictício */
function demoFeed(): EsportsFeed {
  const t = TEAMS.map((x) => ({ id: x.id, name: x.name, acronym: x.tag, logo: null }))
  const now = Date.now()
  const mk = (i: number, a: number, b: number, status: EsportsMatch['status'], offsetH: number, score: [number, number] = [0, 0]): EsportsMatch => ({
    id: `demo-${i}`,
    name: `${t[a].name} vs ${t[b].name}`,
    status,
    beginAt: new Date(now + offsetH * 3600_000).toISOString(),
    bestOf: 3,
    teams: [t[a], t[b]],
    score,
    winnerId: status === 'finished' ? (score[0] > score[1] ? t[a].id : t[b].id) : null,
    league: 'Clutch League',
    leagueLogo: null,
    tournament: 'Major Season (demo)',
    serie: 'Temporada 2026',
    stream: null,
  })
  return {
    source: 'demo',
    fetchedAt: now,
    running: [mk(1, 0, 7, 'running', -0.5, [1, 0])],
    upcoming: [mk(2, 1, 6, 'not_started', 2), mk(3, 2, 5, 'not_started', 5), mk(4, 3, 4, 'not_started', 26)],
    past: [mk(5, 0, 3, 'finished', -20, [2, 1]), mk(6, 5, 6, 'finished', -24, [0, 2]), mk(7, 1, 2, 'finished', -30, [2, 0])],
    tournaments: [
      {
        id: 'demo-t1',
        name: 'Major Season (demo)',
        league: 'Clutch League',
        leagueLogo: null,
        serie: 'Temporada 2026',
        tier: 's',
        prizepool: '1,000,000 United States Dollar',
        prizeUsd: 1_000_000,
        beginAt: new Date(now - 3 * 86400_000).toISOString(),
        endAt: new Date(now + 9 * 86400_000).toISOString(),
        teams: t,
        status: 'running',
      },
    ],
  }
}

/** resultados: só partidas dos últimos dias */
const PAST_DAYS = 14
/** próximas: descarta "não iniciadas" com horário passado há mais disto */
const STALE_MS = 12 * 3600_000

export async function getEsports(): Promise<EsportsFeed> {
  if (!hasPandaScore()) return demoFeed()
  try {
    const [running, upcoming, past, tRunning, tUpcoming] = await Promise.all([
      ps<PSMatch[]>('/csgo/matches/running', { per_page: 20 }, 60),
      ps<PSMatch[]>('/csgo/matches/upcoming', { per_page: 30, sort: 'begin_at' }, 300),
      // só partidas disputadas de fato: sem canceladas e sem W.O. (que vêm 0 : 0).
      // O período é obrigatório: no sort por data a PandaScore põe primeiro as partidas sem
      // begin_at (antigas, de meses/anos atrás) — com o range só vêm as recentes, em ordem.
      ps<PSMatch[]>('/csgo/matches/past', { per_page: 40, sort: '-begin_at', 'filter[status]': 'finished', 'filter[forfeit]': 'false', 'range[begin_at]': recentRange(PAST_DAYS) }, 600),
      ps<PSTournament[]>('/csgo/tournaments/running', { per_page: 50 }, 900),
      ps<PSTournament[]>('/csgo/tournaments/upcoming', { per_page: 50 }, 1800),
    ])
    const onlyTeams = (m: PSMatch) => m.opponents.length === 2 && isCS(m)
    const played = (m: PSMatch) => m.status === 'finished' && !m.forfeit && m.winner_id !== null && m.results.some((r) => r.score > 0)
    // "não iniciada" com horário muito no passado = partida abandonada no calendário
    const stale = (m: PSMatch) => Date.parse(m.begin_at ?? m.scheduled_at ?? '') < Date.now() - STALE_MS
    // maior premiação primeiro; sem premiação informada vai para o fim
    const tournaments = [...tRunning.filter(isCS).map((t) => mapTournament(t, 'running')), ...tUpcoming.filter(isCS).map((t) => mapTournament(t, 'upcoming'))].sort(
      (a, b) => (b.prizeUsd ?? -1) - (a.prizeUsd ?? -1),
    )
    const feed: EsportsFeed = {
      source: 'pandascore',
      fetchedAt: Date.now(),
      running: await withRounds(running.filter(onlyTeams)),
      upcoming: upcoming.filter((m) => onlyTeams(m) && !stale(m)).map(mapMatch),
      past: past
        .filter((m) => onlyTeams(m) && played(m))
        .map(mapMatch)
        .sort((a, b) => Date.parse(b.beginAt ?? '') - Date.parse(a.beginAt ?? '')),
      tournaments,
    }
    kvSet('esports:last', feed)
    return feed
  } catch (e) {
    // nunca mostrar o calendário de demonstração no lugar dos dados reais:
    // usa a última leitura real guardada; sem nenhuma, devolve vazio marcado como indisponível
    console.warn('[esports] falha na PandaScore:', (e as Error).message)
    const last = kvGet<EsportsFeed>('esports:last')
    return last
      ? { ...last, stale: true }
      : { source: 'pandascore', fetchedAt: Date.now(), running: [], upcoming: [], past: [], tournaments: [], stale: true }
  }
}

/** estatísticas reais do jogador (plano Historical); null quando indisponível */
export async function getPlayerStats(playerId: string): Promise<{ stats: { label: string; value: string }[] | null; note: string | null }> {
  const p = PLAYERS.find((x) => x.id === playerId)
  if (!p?.extId) {
    const note =
      p?.role === 'COACH'
        ? 'Coach representa a comissão técnica do time.'
        : 'Jogador fictício (modo demonstração).'
    return { stats: null, note }
  }
  try {
    const s = await ps<Record<string, unknown>>(`/csgo/players/${p.extId}/stats`, {}, 3600)
    const totals = (s.stats as { totals?: Record<string, number>; per_game_averages?: Record<string, number> } | undefined) ?? {}
    const avg = totals.per_game_averages ?? {}
    const tot = totals.totals ?? {}
    const rows = [
      ['Mapas jogados', tot.games_played],
      ['Kills', tot.kills],
      ['Mortes', tot.deaths],
      ['Assistências', tot.assists],
      ['Headshots', tot.headshots],
      ['ADR', avg.adr],
      ['K/D', tot.kills && tot.deaths ? tot.kills / tot.deaths : undefined],
      ['Rating', avg.hltv_game_rating ?? avg.rating],
    ]
      .filter(([, v]) => typeof v === 'number')
      .map(([l, v]) => ({ label: l as string, value: (v as number).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) }))
    return { stats: rows.length ? rows : null, note: rows.length ? null : 'A PandaScore não retornou estatísticas para este jogador.' }
  } catch (e) {
    const status = (e as { status?: number }).status
    return {
      stats: null,
      note: status === 401 || status === 403 ? 'Estatísticas detalhadas exigem o plano Historical da PandaScore.' : 'Estatísticas indisponíveis no momento.',
    }
  }
}

interface PSGame {
  position: number
  status: 'not_started' | 'running' | 'finished'
  length: number | null
  winner: { id: number | null } | null
}

/** mapas e elencos de uma partida real; jogadores do mercado vêm ligados ao catálogo */
export async function getMatchDetail(id: string): Promise<EsportsMatchDetail | null> {
  // partida de demonstração: elencos do catálogo fictício
  if (id.startsWith('demo-') || !hasPandaScore()) return null
  const m = await ps<PSMatch>(`/matches/${encodeURIComponent(id)}`, {}, 45)
  const ids = m.opponents.filter((o) => o.type === 'Team').map((o) => o.opponent.id)
  const teams = ids.length ? await ps<PSTeam[]>('/csgo/teams', { 'filter[id]': ids.join(','), per_page: 10 }, 3600) : []
  // rounds e nome de cada mapa (DRAFT5), só quando a série bate com a PandaScore
  const got = m.status === 'not_started' ? null : await matchBody(m.id).catch(() => null)
  const total = (x: PSMatch) => x.results.reduce((s, r) => s + r.score, 0)
  const body = got?.body && (sameSeries(m, got.body) || total(m) !== total(got.body)) ? mergeBody(m, got.body) : null
  return {
    matchId: m.id,
    games: [...((m as unknown as { games?: PSGame[] }).games ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((g) => {
        const bg = body?.games?.find((x) => x.position === g.position)
        const rounds = bg?.rounds_score?.length ? Object.fromEntries(bg.rounds_score.map((r) => [String(r.team_id), r.score])) : null
        // a leitura do DRAFT5 pode estar à frente (mapa já começou)
        const status = g.status === 'not_started' && bg?.status === 'running' ? 'running' : g.status
        // rounds só do mesmo ponto do mapa (a junção descarta rounds atrasados)
        return { position: g.position, status, winnerId: g.winner?.id ?? null, minutes: g.length ? Math.round(g.length / 60) : null, map: bg?.map?.name ?? null, rounds }
      }),
    rosters: ids.map((tid) => {
      const t = teams.find((x) => x.id === tid)
      const active = (t?.players ?? []).filter((p) => p.active !== false)
      return {
        teamId: tid,
        players: active.map((p) => ({
          extId: p.id,
          playerId: playerById(`ps-p${p.id}`) ? `ps-p${p.id}` : null,
          nick: p.name,
          name: [p.first_name, p.last_name].filter(Boolean).join(' ') || p.name,
          photo: p.image_url,
          country: p.nationality,
        })),
      }
    }),
  }
}
