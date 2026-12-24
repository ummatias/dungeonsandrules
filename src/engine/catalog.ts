import type { CreatureKind, FixtureKind, ItemKind, Terrain } from './types'

/** A name, and with the article its gender asks for. */
export interface Noun {
  readonly name: string
  readonly feminine: boolean
  /** "o Lobo", "a Medusa" */
  readonly the: string
  /** "O Lobo", "A Medusa", to open a sentence. */
  readonly The: string
}
const m = (name: string): Noun => ({ name, feminine: false, the: `o ${name}`, The: `O ${name}` })
const f = (name: string): Noun => ({ name, feminine: true, the: `a ${name}`, The: `A ${name}` })

const CREATURES: Readonly<Record<CreatureKind, Noun>> = {
  skeleton: m('Esqueleto'),
  goblin: m('Goblin'),
  wolf: m('Lobo'),
  rat: m('Rato'),
  mage: m('Mago'),
  wraith: m('Espectro'),
  medusa: f('Medusa'),
  mimic: m('Mímico'),
  wisp: m('Fátuo'),
  mummy: f('Múmia'),
  witch: f('Bruxa'),
  ogre: m('Ogro'),
  troll: m('Troll'),
  demon: m('Demônio'),
  cyclops: m('Ciclope'),
  minotaur: m('Minotauro'),
  spider: f('Aranha'),
  snake: f('Cobra'),
  zombie: m('Zumbi'),
  orc: m('Orc'),
  dwarf: m('Anão'),
  vampire: m('Vampiro'),
  giant: m('Gigante'),
  oracle: m('Oráculo'),
  reaper: m('Ceifador'),
  titan: m('Titã'),
  chuck: m('Chuck'),
  gargoyle: f('Gárgula'),
  ooze: f('Gosma'),
  banshee: f('Banshee'),
  golem: m('Golem'),
  thief: m('Ladrão'),
  bandit: m('Bandido'),
  cultist: m('Cultista'),
}
const FIXTURES: Readonly<Record<FixtureKind, Noun>> = {
  torch: f('Tocha'),
  mirror: m('Espelho'),
  lever: f('Alavanca'),
  bell: m('Sino'),
  prism: m('Prisma'),
  generator: m('Gerador'),
}
const ITEMS: Readonly<Record<ItemKind, Noun>> = {
  gold: m('Ouro'),
  gem: f('Gema'),
  scroll: m('Papiro'),
  torch: f('Tocha'),
  mirror: m('Espelho'),
  molotov: m('Molotov'),
  frost: f('Bomba de Gelo'),
  acid: m('Frasco de Ácido'),
  antidote: m('Antídoto'),
  seal: m('Selo do Ceifador'),
  vial: m('Frasco Purificador'),
  firebomb: f('Bomba de Fogo'),
  smoke: f('Bomba de Fumaça'),
  displacement: m('Papiro de Deslocamento'),
  flare: m('Sinalizador'),
  shield: m('Escudo'),
  mask: f('Máscara'),
  boots: f('Botas da Ponte'),
  gloves: f('Luvas Isolantes'),
  hourglass: f('Ampulheta'),
  rune: f('Runa de Troca'),
  bow: m('Arco'),
  charm: m('Amuleto da Âncora'),
}
const TERRAIN: Readonly<Record<Terrain, Noun>> = {
  floor: m('Chão'),
  wall: f('Parede'),
  lava: f('Lava'),
  spikes: m('Espinhos'),
  spikes_off: m('Espinhos Recolhidos'),
  rubble: m('Entulho'),
  bridge: f('Ponte'),
  shadow: f('Sombra'),
  door: f('Porta Fechada'),
  door_open: f('Porta Aberta'),
  exit: f('Saída'),
  swamp: m('Pântano'),
  pit: m('Fosso'),
  moss: m('Musgo'),
  drymoss: m('Musgo Seco'),
  planks: f('Tábuas'),
  burning: m('Fogo'),
  ash: f('Cinzas'),
  water: f('Água'),
  electric: m('Piso Elétrico'),
  reflect_cw: m('Piso Refletor'),
  reflect_ccw: m('Piso Refletor'),
  plate: f('Placa de Pressão'),
}

export const creatureNoun = (k: CreatureKind): Noun => CREATURES[k]
export const fixtureNoun = (k: FixtureKind): Noun => FIXTURES[k]
export const itemName = (k: ItemKind): string => ITEMS[k].name
export const terrainNoun = (t: Terrain): Noun => TERRAIN[t]
