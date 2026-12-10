import { blockedFor, clientIp, createResetToken, findUserByEmail, recordAttempt, validEmail } from '@/server/auth'
import { appUrl, sendMail } from '@/server/mail'
import { fail, json, readBody } from '@/server/http'

export const runtime = 'nodejs'

/** pede o link de redefinição. A resposta é sempre a mesma (não revela se o e-mail existe). */
export async function POST(req: Request) {
  const b = await readBody<{ email: string }>(req)
  const email = String(b.email ?? '').trim().toLowerCase()
  if (!validEmail(email)) return fail('Digite um e-mail válido.')
  const keys = [`forgot:${email}`, `forgot-ip:${await clientIp()}`]
  if (blockedFor(keys[0], 3) || blockedFor(keys[1], 10)) return fail('Muitos pedidos. Tente de novo em alguns minutos.', 429)
  keys.forEach(recordAttempt)
  const user = findUserByEmail(email)
  if (user && !user.is_guest) {
    const link = `${appUrl(req)}/redefinir-senha?token=${createResetToken(user.id)}`
    const text = `Olá, ${user.name}!\n\nPara criar uma nova senha no Clutch FC, abra o link abaixo (vale por 30 minutos):\n${link}\n\nSe não foi você, ignore este e-mail: sua senha continua a mesma.`
    const html = `<p>Olá, ${user.name.replace(/[<>&]/g, '')}!</p><p>Para criar uma nova senha no Clutch FC, clique no link abaixo (vale por 30 minutos):</p><p><a href="${link}">Redefinir minha senha</a></p><p>Se não foi você, ignore este e-mail: sua senha continua a mesma.</p>`
    await sendMail(user.email, 'Redefinir sua senha · Clutch FC', text, html).catch(() => false)
  }
  return json({ ok: true })
}
