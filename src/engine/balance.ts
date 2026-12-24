/** Every tunable number from section 10.2 of the design document. */
export const BALANCE = {
  ratThreshold: 10,
  packSize: 2,
  hordeSize: 2,
  oracleThreshold: 4,
  reaperRadius: 2,
  titanBandDepth: 3,
  webLength: 2,
  throwRange: 3,
  teleportRange: 3,
  bowDistance: 5,
  /** Durations count the player actions that follow the one that started them. */
  frozenTurns: 3,
  burningTurns: 3,
  smokeTurns: 1,
  flareTurns: 3,
  bellTurns: 1,
  /** The Hourglass holds the turn it is used on and the next one. Each step here adds another. */
  stasisTurns: 0,
} as const
