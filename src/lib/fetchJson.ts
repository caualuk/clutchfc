/**
 * fetch de JSON com novas tentativas em falha de rede (servidor reiniciando, conexão caindo).
 * Erros HTTP com mensagem da API não são repetidos: viram Error com essa mensagem.
 */
export async function fetchJson<T>(url: string, tries = 4): Promise<T> {
  let last: unknown
  for (let i = 0; i < tries; i++) {
    let res: Response
    try {
      res = await fetch(url, { cache: 'no-store' })
    } catch (e) {
      last = e
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)))
      continue
    }
    const data = await res.json().catch(() => null)
    // 5xx: o servidor pode estar subindo; tenta de novo
    if (res.status >= 500 && i < tries - 1) {
      last = new Error((data as { error?: string } | null)?.error ?? `Erro ${res.status}`)
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)))
      continue
    }
    if (!res.ok) throw new Error((data as { error?: string } | null)?.error ?? 'Detalhes indisponíveis.')
    return data as T
  }
  throw new Error(last instanceof Error && last.message !== 'Failed to fetch' ? last.message : 'Não foi possível conectar ao servidor agora. Tente de novo em instantes.')
}
