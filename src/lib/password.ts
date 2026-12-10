/** regra de senha (a mesma do servidor, em src/server/auth.ts); null = ok */
export function passwordProblem(password: string) {
  if (password.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.'
  if (password.length > 128) return 'A senha pode ter no máximo 128 caracteres.'
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) return 'Use letras e números na senha.'
  return null
}
