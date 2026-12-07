import 'server-only'
import { NextResponse } from 'next/server'
import { currentUser } from './auth'
import { GameError } from './engine'

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status })
export const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status })

/** executa o handler exigindo sessão; converte GameError em 400 */
export async function withUser<T>(fn: (user: NonNullable<Awaited<ReturnType<typeof currentUser>>>) => Promise<T>) {
  const user = await currentUser()
  if (!user) return fail('Faça login para continuar.', 401)
  try {
    return json(await fn(user))
  } catch (e) {
    if (e instanceof GameError) return fail(e.message)
    console.error(e)
    return fail('Erro inesperado no servidor.', 500)
  }
}

export async function readBody<T>(req: Request): Promise<Partial<T>> {
  try {
    return (await req.json()) as Partial<T>
  } catch {
    return {}
  }
}
