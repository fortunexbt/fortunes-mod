import { Blocco } from './blocco'
import type { ArcadeGame, GameId } from './board'
import { Salto } from './salto'
import { Saturno } from './saturno'

export { type ArcadeGame, type Controls, type GameId, type GameState, instructions, titles } from './board'

export function arcade(id:GameId,seed=Math.floor(Math.random()*4294967296)):ArcadeGame {
  const Game={salto:Salto,blocco:Blocco,saturno:Saturno}[id]
  return new Game(seed).init()
}
