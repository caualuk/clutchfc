/** Datas e horários das partidas (fuso do navegador, pt-BR). */

const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const day = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })
const longDay = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
const dayDiff = (d: Date) => Math.round((startOfDay(d) - startOfDay(new Date())) / 86_400_000)

/** "14:30" */
export const hourOf = (iso: string) => time.format(new Date(iso))

/** "Hoje", "Amanhã", "Ontem" ou "sex., 12 de dez." */
export function dayLabel(iso: string, long = false) {
  const d = new Date(iso)
  const diff = dayDiff(d)
  if (diff === 0) return 'Hoje'
  if (diff === 1) return 'Amanhã'
  if (diff === -1) return 'Ontem'
  const s = (long ? longDay : day).format(d)
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** "Hoje · 14:30" / "Sex., 12 de dez. · 09:00" */
export const dateTime = (iso: string | null) => (iso ? `${dayLabel(iso)} · ${hourOf(iso)}` : 'Data a definir')

/** "em 25 min", "em 3h", "há 2h" (só para até 24 h de distância) */
export function relativeTo(iso: string | null) {
  if (!iso) return null
  const diff = new Date(iso).getTime() - Date.now()
  const abs = Math.abs(diff)
  if (abs < 60_000) return 'agora'
  if (abs < 3_600_000) return diff > 0 ? `em ${Math.round(abs / 60_000)} min` : `há ${Math.round(abs / 60_000)} min`
  if (abs < 86_400_000) return diff > 0 ? `em ${Math.round(abs / 3_600_000)}h` : `há ${Math.round(abs / 3_600_000)}h`
  return null
}

/** chave do dia (para agrupar listas) */
export const dayKey = (iso: string | null) => (iso ? new Date(startOfDay(new Date(iso))).toISOString() : 'sem-data')
