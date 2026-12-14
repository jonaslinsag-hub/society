import { calcularElegibilidade, passouDoCorte } from './elegibilidade'
import { JOGADORES_POR_TIME } from '../tipos'
import type { Jogador, Partida, Presenca, Time } from '../tipos'

export interface MovimentoJogador {
  jogadorId: string
  deTimeId: string | null // null = chegou depois e estava sem time
  paraTimeId: string
}

export interface EntradaPlano {
  campo: [string, string] // times do próximo jogo
  fila: string[] // times esperando, na ordem
  membros: Map<string, string[]> // timeId -> ids dos jogadores
  livres: string[] // titulares sem time (chegaram depois), por ordem de chegada
  jogos: Map<string, number> // jogos já feitos por jogador na noite
  ordem: Map<string, number> // ordem de chegada de cada jogador
}

export interface DadosRodizio {
  jogadores: Jogador[]
  presencas: Presenca[]
  partidas: Partida[]
  noiteId: string
  horaCorte: string
  horaSimulada: string | null
  campo: [string, string]
  fila: string[]
}

export function montarEntradaPlano(d: DadosRodizio): EntradaPlano {
  const membros = new Map<string, string[]>()
  const ordem = new Map<string, number>()

  for (const p of d.presencas) {
    if (p.status !== 'chegou') continue
    ordem.set(p.jogadorId, p.ordemChegada ?? 0)
    if (p.timeId) {
      membros.set(p.timeId, [...(membros.get(p.timeId) ?? []), p.jogadorId])
    }
  }

  const jogos = new Map<string, number>()
  for (const part of d.partidas) {
    if (part.noiteId !== d.noiteId || part.status === 'agendada') continue
    for (const id of [...part.jogadoresAIds, ...part.jogadoresBIds]) {
      jogos.set(id, (jogos.get(id) ?? 0) + 1)
    }
  }

  const elegiveis = calcularElegibilidade(
    d.jogadores,
    d.presencas,
    passouDoCorte(d.horaCorte, d.horaSimulada, new Date()),
  )
  const livres = elegiveis.titulares
    .filter((i) => i.presenca.timeId === null)
    .map((i) => i.jogador.id)

  return { campo: d.campo, fila: d.fila, membros, livres, jogos, ordem }
}

// Descobre quem precisa subir para completar os times que vão jogar.
// 1) quem está livre/sem time (fora ou chegada posterior)
// 2) jogadores do time que está esperando há mais tempo (primeiro da fila)
export function planejarCompletar(e: EntradaPlano): MovimentoJogador[] {
  const membros = new Map<string, string[]>()
  e.membros.forEach((ids, timeId) => membros.set(timeId, [...ids]))
  const livres = [...e.livres]
  const movimentos: MovimentoJogador[] = []

  for (const timeId of e.campo) {
    const atuais = membros.get(timeId) ?? []
    let faltam = JOGADORES_POR_TIME - atuais.length
    if (faltam <= 0) continue

    while (faltam > 0 && livres.length > 0) {
      const id = livres.shift()
      if (!id) break
      atuais.push(id)
      movimentos.push({ jogadorId: id, deTimeId: null, paraTimeId: timeId })
      faltam--
    }

    for (const doadorId of e.fila) {
      if (faltam <= 0) break
      if (doadorId === timeId) continue

      const doador = membros.get(doadorId) ?? []
      if (doador.length === 0) continue

      const candidatos = [...doador].sort(
        (a, b) =>
          (e.jogos.get(a) ?? 0) - (e.jogos.get(b) ?? 0) ||
          (e.ordem.get(a) ?? 0) - (e.ordem.get(b) ?? 0),
      )
      const sobem = candidatos.slice(0, Math.min(faltam, candidatos.length))

      for (const id of sobem) {
        atuais.push(id)
        movimentos.push({ jogadorId: id, deTimeId: doadorId, paraTimeId: timeId })
      }
      membros.set(
        doadorId,
        doador.filter((id) => !sobem.includes(id)),
      )
      faltam -= sobem.length
    }

    membros.set(timeId, atuais)
  }

  return movimentos
}

export function aplicarMovimentos(
  presencas: Presenca[],
  movimentos: MovimentoJogador[],
): Presenca[] {
  const destino = new Map<string, string>(
    movimentos.map((m) => [m.jogadorId, m.paraTimeId] as const),
  )
  return presencas.map((p) => {
    const novo = destino.get(p.jogadorId)
    return novo ? { ...p, timeId: novo } : p
  })
}

export function contarTimesCompletos(
  times: Time[],
  presencas: Presenca[],
): number {
  return times.filter((t) => {
    const qtd = presencas.filter(
      (p) => p.status === 'chegou' && p.timeId === t.id,
    ).length
    return qtd >= JOGADORES_POR_TIME
  }).length
}

// Regra pós-partida:
// - Vitória: vencedor fica, perdedor vai para o fim da fila, próximo da fila entra.
// - Empate com 4 ou 5 times completos: saem os 2 times que jogaram e entram os 2 próximos.
//   A prioridade de quem entra depois respeita a ordem original dos times (ex.: Time 1 antes do Time 2).
// - Empate com 3 times: usa o vencedor definido nos pênaltis ("vencedorPenaltisId").
export function aposPartida(params: {
  times: Time[]
  campo: [string, string]
  fila: string[]
  golsA: number
  golsB: number
  timeAId: string
  timeBId: string
  totalTimesCompletos: number
  vencedorPenaltisId?: 'A' | 'B'
  quemSai?: 'A' | 'B'
}): { campo: [string, string]; fila: string[] } {
  const {
    times,
    fila,
    golsA,
    golsB,
    timeAId,
    timeBId,
    totalTimesCompletos,
    vencedorPenaltisId,
    quemSai,
  } = params

  const empatou = golsA === golsB

  if (empatou && totalTimesCompletos >= 4 && fila.length >= 2) {
    const [novoA, novoB, ...restanteFila] = fila
    const saemOrdenadosPorOrdemOriginal = [timeAId, timeBId].sort((id1, id2) => {
      const o1 = times.find((t) => t.id === id1)?.ordem ?? 99
      const o2 = times.find((t) => t.id === id2)?.ordem ?? 99
      return o1 - o2
    })
    return {
      campo: [novoA, novoB],
      fila: [...restanteFila, ...saemOrdenadosPorOrdemOriginal],
    }
  }

  let vencedorId = timeAId
  let perdedorId = timeBId

  if (empatou && vencedorPenaltisId) {
    vencedorId = vencedorPenaltisId === 'A' ? timeAId : timeBId
    perdedorId = vencedorPenaltisId === 'A' ? timeBId : timeAId
  } else if (golsB > golsA || (empatou && quemSai === 'A')) {
    vencedorId = timeBId
    perdedorId = timeAId
  }

  const [desafiante, ...resto] = [...fila, perdedorId]
  return { campo: [vencedorId, desafiante], fila: resto }
}