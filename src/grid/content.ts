import type { CreatureKind, FixtureKind, ItemKind, Terrain } from '../engine/types'

type Holds =
  | { readonly creature: CreatureKind }
  | { readonly item: ItemKind }
  | { readonly fixture: FixtureKind }
  | { readonly terrain: Terrain }

export interface Content {
  /** Short enough for a cell on a phone. */
  readonly name: string
  readonly rule: string
  readonly holds: Holds
  /** What a newcomer would guess from the name alone. The generator plays against this guess. */
  readonly looks: 'safe' | 'deadly' | 'wall'
  /** The first floor (0 to 2) it appears on. */
  readonly floor: number
  /** How often the generator reaches for it. */
  readonly weight: number
  /** The most one grid should hold, per 100 cells. */
  readonly most: number
}

const creature = (kind: CreatureKind, name: string, looks: Content['looks'], floor: number, weight: number, most: number, rule: string): Content =>
  ({ name, rule, holds: { creature: kind }, looks, floor, weight, most })
const item = (kind: ItemKind, name: string, floor: number, weight: number, most: number, rule: string): Content =>
  ({ name, rule, holds: { item: kind }, looks: 'safe', floor, weight, most })
const ground = (kind: Terrain, name: string, looks: Content['looks'], floor: number, weight: number, most: number, rule: string): Content =>
  ({ name, rule, holds: { terrain: kind }, looks, floor, weight, most })

/** Everything a cell can hold. The rule texts say what the engine does, in the words of a flat page. */
export const CONTENT = {
  start: ground('floor', 'Início', 'safe', 0, 0, 1, 'Onde você começa.'),
  exit: ground('exit', 'Saída', 'safe', 0, 0, 1, 'Chegue até ela para concluir o andar.'),
  wall: ground('wall', 'Parede', 'wall', 0, 5, 9, 'Não dá para entrar nela. Ela barra luz, olhares e teias.'),

  rubble: ground('rubble', 'Entulho', 'safe', 0, 5, 7, 'Chão seguro.'),
  moss: ground('moss', 'Musgo', 'safe', 0, 5, 7, 'Chão seguro.'),
  planks: ground('planks', 'Tábuas', 'safe', 0, 5, 7, 'Chão seguro.'),
  spikes: ground('spikes', 'Espinhos', 'deadly', 0, 3, 5, 'Mortais.'),
  pit: ground('pit', 'Fosso', 'deadly', 0, 3, 5, 'Mortal.'),
  swamp: ground('swamp', 'Pântano', 'deadly', 1, 3, 4, 'Mortal.'),
  lava: ground('lava', 'Lava', 'deadly', 0, 2, 3, 'Mortal, e as 4 células ao lado também, não importa o que tenham.'),
  shadow: ground('shadow', 'Sombra', 'safe', 1, 3, 5, 'Segura, a menos que haja um Fátuo na página. Nesse caso, toda Sombra sem luz de Tocha é mortal.'),
  water: ground('water', 'Água', 'wall', 2, 1.5, 4, 'Não dá para entrar nela, mas a energia passa por ela.'),
  electric: ground('electric', 'Elétrico', 'deadly', 2, 1.5, 3, 'Mortal enquanto recebe energia de um Gerador, passando por Água ou por outros pisos Elétricos encostados. Fora isso, seguro.'),

  goblin: creature('goblin', 'Goblin', 'safe', 0, 5, 7, 'Seguro. Mesmo assim, conta como criatura.'),
  skeleton: creature('skeleton', 'Esqueleto', 'deadly', 0, 4, 6, 'Mortal.'),
  rat: creature('rat', 'Rato', 'safe', 0, 4, 10, 'Seguro enquanto a página tiver menos de 10 Ratos. A partir de 10, todos os Ratos são mortais.'),
  wolf: creature('wolf', 'Lobo', 'safe', 0, 5, 8, 'Seguro sozinho. Lobos lado a lado formam uma alcateia, e a alcateia inteira é mortal.'),
  thief: creature('thief', 'Ladrão', 'safe', 0, 4, 5, 'Seguro. Ouro e Gemas ao lado de um Ladrão são mortais.'),
  bandit: creature('bandit', 'Bandido', 'deadly', 1, 2, 3, 'Mortal.'),
  cultist: creature('cultist', 'Cultista', 'safe', 1, 4, 5, 'Seguro, até ser mordido por um Vampiro.'),
  zombie: creature('zombie', 'Zumbi', 'deadly', 0, 3, 5, 'Mortal. Zumbis lado a lado formam uma horda, que também mata em toda célula ao lado dela que não tenha criatura.'),
  mummy: creature('mummy', 'Múmia', 'deadly', 0, 2, 3, 'Mortal, e as 4 células ao lado também, a menos que tenham uma criatura.'),
  snake: creature('snake', 'Cobra', 'deadly', 0, 2, 3, 'Mortal. Seu veneno mata nas 4 células ao lado, a menos que tenham uma criatura.'),
  orc: creature('orc', 'Orc', 'deadly', 0, 4, 7, 'Mortal. Quando um Orc e um Anão ficam lado a lado, os grupos inteiros dos dois lutam. O grupo menor é destruído, e suas células ficam seguras. No empate, os dois são destruídos.'),
  dwarf: creature('dwarf', 'Anão', 'deadly', 0, 4, 7, 'Mortal. Luta com os Orcs ao seu lado: veja Orc.'),
  mage: creature('mage', 'Mago', 'safe', 1, 1, 0.6, 'Seguro, e silencia a aura de todos os Espectros da página. Um Papiro em uma das 8 células ao redor de um Mago torna os dois mortais.'),
  wraith: creature('wraith', 'Espectro', 'deadly', 1, 2, 3, 'Mortal. Sua aura mata nas 8 células ao redor, a menos que tenham uma criatura. A luz de uma Tocha desfaz a aura nas células que ilumina.'),
  giant: creature('giant', 'Gigante', 'deadly', 1, 2, 3, 'Mortal. Dois Gigantes na mesma linha ou coluna esmagam todas as criaturas entre eles, e essas células ficam seguras. Uma Parede entre os dois impede isso.'),
  vampire: creature('vampire', 'Vampiro', 'deadly', 1, 2, 3, 'Mortal. Bandidos, Ladrões e Cultistas ao lado dele viram Vampiros, um após o outro.'),
  spider: creature('spider', 'Aranha', 'deadly', 1, 1.5, 2, 'Mortal. Sua teia bloqueia as 2 células seguintes nas 4 direções, a menos que tenham uma criatura. Uma Parede barra a teia.'),
  wisp: creature('wisp', 'Fátuo', 'deadly', 1, 1.5, 1.5, 'O fogo-fátuo. Mortal, e toda Sombra da página sem luz de Tocha também.'),
  ogre: creature('ogre', 'Ogro', 'deadly', 2, 1.5, 1.5, 'Mortal, e as 4 células ao lado também, mesmo que tenham uma criatura.'),
  demon: creature('demon', 'Demônio', 'deadly', 2, 1.5, 1.5, 'Mortal, e as 8 células ao redor também, a menos que tenham uma criatura.'),
  reaper: creature('reaper', 'Ceifador', 'deadly', 2, 1, 1, 'Mortal, e toda célula a até 2 de distância também, incluindo as diagonais. Paredes não ajudam.'),
  oracle: creature('oracle', 'Oráculo', 'safe', 2, 1, 1, 'Seguro. Com 4 ou mais criaturas mortais nas 8 células ao redor dele, nenhuma criatura pode ferir você nessas células.'),
  cyclops: creature('cyclops', 'Ciclope', 'deadly', 2, 1, 1, 'Mortal. Seu olhar mata ao longo da linha e da coluna dele, até uma Parede. Um Espelho desvia o olhar no sentido horário.'),
  medusa: creature('medusa', 'Medusa', 'deadly', 2, 1, 1, 'Mortal. As criaturas na linha e na coluna dela, até uma Parede, viram pedra: não fazem nada e bloqueiam o caminho. Se houver um Espelho alinhado com ela, só ela vira pedra, e a célula dela fica segura.'),
  minotaur: creature('minotaur', 'Minotauro', 'deadly', 2, 1, 1, 'Mortal. Bloqueia todas as células da linha e da coluna dele, até uma Parede, a menos que tenham uma criatura.'),
  gargoyle: creature('gargoyle', 'Gárgula', 'deadly', 2, 1, 1, 'Mortal, e toda criatura na linha e na coluna dela, até uma Parede, também.'),
  banshee: creature('banshee', 'Banshee', 'deadly', 2, 1.5, 1.5, 'Mortal, e toda criatura nas 8 células ao redor também.'),
  witch: creature('witch', 'Bruxa', 'deadly', 2, 1, 1.5, 'Mortal. Ela amaldiçoa o item mais próximo na linha e na coluna dela, até uma Parede. Pisar nele é mortal.'),
  mimic: creature('mimic', 'Mímico', 'deadly', 2, 1.5, 2, 'Age como a criatura mais próxima na linha ou na coluna dele, até uma Parede, com os poderes dela. Se houver várias à mesma distância, age como todas. Seguro se não vir nenhuma.'),
  troll: creature('troll', 'Troll', 'deadly', 2, 1, 1, 'Mortal. Uma criatura destruída em uma das 4 células ao lado dele se levanta de novo.'),
  golem: creature('golem', 'Golem', 'deadly', 2, 0.7, 1, 'Mortal. Nem ele nem as criaturas na linha e na coluna dele, até uma Parede, podem ser silenciados ou acalmados.'),

  gold: item('gold', 'Ouro', 0, 4, 5, 'Seguro, e vale 1. Mas não ao lado de um Ladrão.'),
  gem: item('gem', 'Gema', 0, 2, 3, 'Segura, e vale 5. Mas não ao lado de um Ladrão.'),
  scroll: item('scroll', 'Papiro', 1, 2.5, 3, 'Seguro, e vale 2. Mas não nas 8 células ao redor de um Mago.'),
  bow: item('bow', 'Arco', 1, 1, 1, 'Pise nele para silenciar toda criatura mortal a exatamente 5 células de você, na mesma linha ou coluna. A célula dela fica segura. Paredes não importam.'),
  molotov: item('molotov', 'Molotov', 2, 1, 1, 'Pise nele para destruir todas as criaturas e itens nas 8 células ao seu redor. O chão continua como está.'),
  antidote: item('antidote', 'Antídoto', 2, 0.7, 1, 'Pise nele e o veneno das Cobras não poderá ferir você nesta página. As Cobras ainda podem.'),
  shield: item('shield', 'Escudo', 2, 0.6, 1, 'Pise nele para barrar, uma única vez, o próximo olhar de Ciclope ou maldição de Bruxa.'),
  mask: item('mask', 'Máscara', 2, 0.6, 1, 'Pise nela para poder atravessar criaturas mortais do mesmo tipo que estejam lado a lado.'),
  torch: { name: 'Tocha', rule: 'Segura. Ilumina a linha e a coluna dela, até uma Parede. Você não precisa pisar nela.', holds: { fixture: 'torch' }, looks: 'safe', floor: 1, weight: 1.5, most: 2 },
  mirror: { name: 'Espelho', rule: 'Seguro. Desvia olhares: veja Ciclope e Medusa.', holds: { fixture: 'mirror' }, looks: 'safe', floor: 2, weight: 1, most: 1 },
  generator: { name: 'Gerador', rule: 'Não dá para entrar nele. Dá energia à Água e aos pisos Elétricos encostados nele.', holds: { fixture: 'generator' }, looks: 'wall', floor: 2, weight: 0.8, most: 1 },
} satisfies Record<string, Content>

export type Kind = keyof typeof CONTENT
export const KINDS = Object.keys(CONTENT) as Kind[]
export const content = (kind: Kind): Content => CONTENT[kind]
