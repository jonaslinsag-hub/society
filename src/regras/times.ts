import { JOGADORES_POR_TIME, MAX_JOGADORES, MAX_TIMES } from '../tipos'

export const TIMES_PADRAO = [
  { nome: 'Time 1', cor: '#ef4444' },
  { nome: 'Time 2', cor: '#3b82f6' },
  { nome: 'Time 3', cor: '#eab308' },
  { nome: 'Time 4', cor: '#22c55e' },
  { nome: 'Time 5', cor: '#a855f7' },
]

export interface ResultadoSorteio {
  grupos: string[][] // ids dos jogadores; o último grupo pode ser o time incompleto
}

// Quantidade de times COMPLETOS (de 5)
export function quantidadeDeTimes(totalTitulares: number): number {
  return Math.min(MAX_TIMES, Math.floor(totalTitulares / JOGADORES_POR_TIME))
}

function embaralhar<T>(lista: T[]): T[] {
  const copia = [...lista]
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copia[i], copia[j]] = [copia[j], copia[i]]
  }
  return copia
}

// Recebe os ids dos titulares. Forma os times completos e, se sobrar gente,
// forma mais um time INCOMPLETO com quem sobrou.
export function sortearTimes(ids: string[]): ResultadoSorteio | null {
  const base = ids.slice(0, MAX_JOGADORES)
  const completos = quantidadeDeTimes(base.length)
  if (completos < 2) return null

  const sorteados = embaralhar(base)
  const grupos: string[][] = []
  for (let i = 0; i < completos; i++) {
    grupos.push(
      sorteados.slice(i * JOGADORES_POR_TIME, (i + 1) * JOGADORES_POR_TIME),
    )
  }
  const sobra = sorteados.slice(completos * JOGADORES_POR_TIME)
  if (sobra.length > 0) grupos.push(sobra)

  return { grupos }
}