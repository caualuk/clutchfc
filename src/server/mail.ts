import 'server-only'

/**
 * Envio de e-mail transacional.
 * Com RESEND_API_KEY e MAIL_FROM no .env.local, envia pela API do Resend (resend.com).
 * Sem provedor configurado, o e-mail NÃO sai: o conteúdo vai para o log do servidor
 * (serve para testar localmente o fluxo de redefinição de senha).
 */
export async function sendMail(to: string, subject: string, text: string, html: string) {
  const key = process.env.RESEND_API_KEY
  const from = process.env.MAIL_FROM
  if (!key || !from) {
    console.log(`\n[mail] provedor de e-mail não configurado — mensagem não enviada.\n[mail] assunto: ${subject}\n${text}\n`)
    return false
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, text, html }),
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) {
    console.warn('[mail] falha no envio:', res.status)
    return false
  }
  return true
}

/** endereço público do app (para links em e-mails) */
export function appUrl(req: Request) {
  return (process.env.APP_URL || new URL(req.url).origin).replace(/\/$/, '')
}
