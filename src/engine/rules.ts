import type { RuleId } from './types'

/** Short rule names, numbered as in section 5 of the design document. */
const TITLES: Readonly<Record<string, string>> = {
  R01: 'Criatura mortal', R02: 'Enxame de Ratos', R03: 'Alcateia', R04: 'Alcateia dividida', R05: 'Imitação', R06: 'Cadeia de Mímicos',
  R07: 'Aura do Espectro e Mago', R08: 'Mago e Papiro', R09: 'Orcs contra Anões', R10: 'Mordida do Vampiro', R11: 'Esmagamento entre Gigantes',
  R12: 'Oráculo', R13: 'Aura do Ceifador', R14: 'Domínio do Titã', R15: 'Chuck', R16: 'Gárgula', R17: 'Fátuo e Sombra', R18: 'Muco da Gosma',
  R19: 'Banshee', R20: 'Golem', R21: 'Olhar da Medusa', R22: 'Espelho e Medusa', R23: 'Regeneração do Troll', R24: 'Teia da Aranha', R25: 'Veneno da Cobra',
  R26: 'Ouro e Ladrão', R27: 'Gema e Ladrão', R28: 'Luz da Tocha', R29: 'Tocha e Sombra', R30: 'Tocha e Espectro', R31: 'Arco', R33: 'Máscara',
  R34: 'Molotov', R35: 'Sino', R36: 'Prisma', R37: 'Ampulheta', R38: 'Bomba de Gelo', R39: 'Escudo', R40: 'Amuleto da Âncora',
  R41: 'Frasco de Ácido', R42: 'Runa de Troca', R43: 'Mecanismo', R44: 'Papiro e Mago', R45: 'Lava', R46: 'Paredes', R47: 'Ponte e Botas',
  R48: 'Água', R49: 'Piso Elétrico', R50: 'Condução', R51: 'Placa de Pressão', R52: 'Piso Refletor', R53: 'Gás venenoso',
  R54: 'Fogo', R55: 'Espinhos', R56: 'Fosso e Ponte',
  // Creatures whose rules the catalogue describes without giving them a number.
  R71: 'Maldição da Múmia', R72: 'Maldição da Bruxa', R73: 'Alcance do Ogro', R74: 'Corrupção do Demônio', R75: 'Olhar do Ciclope', R76: 'Corredores do Minotauro', R77: 'Horda de Zumbis',
  R78: 'Pântano',
}

export const ruleTitle = (id: RuleId): string => TITLES[id] ?? id
