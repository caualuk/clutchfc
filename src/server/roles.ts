import type { Role } from '@/data/game'

/**
 * A PandaScore não informa a função dos jogadores de CS.
 * Este mapa cobre os nomes mais conhecidos do circuito; quem não está aqui
 * recebe uma função estimada (marcada na interface).
 */
const ROLES: Record<string, Role> = {
  // AWPers
  zywoo: 'AWP', m0nesy: 'AWP', sh1ro: 'AWP', broky: 'AWP', w0nderful: 'AWP', s1mple: 'AWP', torzsi: 'AWP',
  jame: 'AWP', molodoy: 'AWP', '910': 'AWP', woro2k: 'AWP', syrson: 'AWP', nqz: 'AWP', ultimate: 'AWP',
  hallzerk: 'AWP', saadzin: 'AWP', headtr1ck: 'AWP', kensizor: 'AWP', bymas: 'AWP', mzinho: 'AWP', sdy: 'AWP',
  // capitães
  fallen: 'IGL', apex: 'IGL', karrigan: 'IGL', chopper: 'IGL', aleksib: 'IGL', gla1ve: 'IGL', cadian: 'IGL',
  siuhy: 'IGL', nexa: 'IGL', hooxi: 'IGL', snax: 'IGL', maj3r: 'IGL', blamef: 'IGL', blitz: 'IGL', bltz: 'IGL',
  magixx: 'IGL', tabsen: 'IGL', msl: 'IGL', biguzera: 'IGL', nafany: 'IGL', jks: 'IGL', rainwaker: 'IGL',
  art: 'IGL', saffee: 'IGL', 'hen1': 'IGL', exit: 'IGL', 'dumau': 'IGL',
  // entries / estrelas de rifle
  donk: 'ENTRY', niko: 'ENTRY', flamez: 'ENTRY', yekindar: 'ENTRY', spinx: 'ENTRY', xertion: 'ENTRY',
  yuurih: 'ENTRY', brollan: 'ENTRY', zont1x: 'ENTRY', im: 'ENTRY', stavn: 'ENTRY', elige: 'ENTRY',
  kyousuke: 'ENTRY', insani: 'ENTRY',
  // lurkers
  ropz: 'LURKER', kscerato: 'LURKER', frozen: 'LURKER', twistzz: 'LURKER', jimpphat: 'LURKER', xantares: 'LURKER',
  hunter: 'LURKER', 'jl': 'LURKER', 'nertz': 'LURKER', 'kylar': 'LURKER', 'senzu': 'LURKER', 'mzhawk': 'LURKER',
  // suportes
  b1t: 'SUPORTE', mezii: 'SUPORTE', rain: 'SUPORTE', magisk: 'SUPORTE', 'tn1r': 'SUPORTE',
  'xns': 'SUPORTE', 'snappi': 'SUPORTE', 'mopoz': 'SUPORTE', 'techno4k': 'SUPORTE',
}

/** nomes de maior destaque ganham um bônus de força (e de preço) */
const STARS: Record<string, number> = {
  zywoo: 0.3, donk: 0.3, m0nesy: 0.25, niko: 0.22, ropz: 0.2, sh1ro: 0.2, s1mple: 0.22, kscerato: 0.15,
  jimpphat: 0.15, w0nderful: 0.15, broky: 0.12, b1t: 0.1, frozen: 0.12, twistzz: 0.1, yuurih: 0.1,
  torzsi: 0.12, flamez: 0.1, jame: 0.1, xantares: 0.1, molodoy: 0.12, fallen: 0.08, spinx: 0.08,
  zont1x: 0.08, elige: 0.08, im: 0.08, '910': 0.1, senzu: 0.1, mzinho: 0.1,
}

const key = (nick: string) => nick.trim().toLowerCase()

export const knownRole = (nick: string): Role | undefined => ROLES[key(nick)]
export const starBoost = (nick: string): number => STARS[key(nick)] ?? 0
