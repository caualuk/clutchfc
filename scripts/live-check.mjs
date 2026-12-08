// Mostra o que a PandaScore informa agora sobre as partidas de CS2 ao vivo,
// para comparar com outras fontes (ex.: abrir a HLTV no navegador).
// Uso: node --env-file=.env.local scripts/live-check.mjs
const token = process.env.PANDASCORE_TOKEN
if (!token) {
  console.error('PANDASCORE_TOKEN não definido (rode com --env-file=.env.local)')
  process.exit(1)
}
const res = await fetch('https://api.pandascore.co/csgo/matches/running?per_page=50', { headers: { Authorization: `Bearer ${token}` } })
console.log(`PandaScore /csgo/matches/running → HTTP ${res.status} · ${new Date().toISOString()}`)
if (!res.ok) process.exit(1)
const list = await res.json()
if (!list.length) console.log('Nenhuma partida de CS2 ao vivo segundo a PandaScore.')
for (const m of list) {
  const [a, b] = m.opponents.map((o) => o.opponent)
  const score = (t) => m.results.find((r) => r.team_id === t?.id)?.score ?? 0
  console.log(`\n${a?.name} ${score(a)} x ${score(b)} ${b?.name}  (MD${m.number_of_games}) · ${m.league?.name ?? ''} ${m.serie?.full_name ?? ''}`)
  for (const g of [...(m.games ?? [])].sort((x, y) => x.position - y.position)) {
    const w = g.winner?.id === a?.id ? a?.name : g.winner?.id === b?.id ? b?.name : '-'
    const extra = Object.keys(g).filter((k) => !['id', 'position', 'status', 'finished', 'winner', 'winner_type', 'begin_at', 'end_at', 'match_id', 'length', 'complete', 'detailed_stats', 'forfeit'].includes(k))
    console.log(`  mapa ${g.position}: ${g.status}${g.finished ? ` · vencedor ${w}` : ''}${g.map?.name ? ` · ${g.map.name}` : ''}${extra.length ? ` · outros campos: ${extra.join(',')}` : ''}`)
  }
}
