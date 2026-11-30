import { MAX_JOGADORES } from '../tipos'
import type { Jogador, Presenca } from '../tipos'
import { horaBrasilia } from '../util/tempo'

export interface ItemChegada {
  jogador: Jogador
  presenca: Presenca
}

export interface ResultadoElegibilidade {
  titulares: ItemChegada[] // dentro do teto de 25, por ordem de chegada
  espera: ItemChegada[] // passaram do teto
  aguardandoCorte: ItemChegada[] // visitantes que chegaram antes das 19:20
  titularesEmpresa: number
  titularesVisitantes: number
}

const porOrdem = (a: ItemChegada, b: ItemChegada) =>
  (a.presenca.ordemChegada ?? 0) - (b.presenca.ordemChegada ?? 0)

// Compara só o horário do dia ("HH:MM") no fuso de Brasília.
export function passouDoCorte(
  horaCorte: string,
  horaSimulada: string | null,
  agora: Date,
): boolean {
  const atual = horaSimulada ?? horaBrasilia(agora)
  return atual >= horaCorte
}

// Regra:
// 0) Quem já foi escalado em um time fica TRAVADO como titular.
// 1) Só conta quem está com status "chegou".
// 2) Empresa sempre tem prioridade, por ordem de chegada.
// 3) Visitantes só entram a partir do corte (19:20), nas vagas que sobraram.
// 4) Teto de 25. O que passar vai para a espera.
export function calcularElegibilidade(
  jogadores: Jogador[],
  presencas: Presenca[],
  visitantesLiberados: boolean,
): ResultadoElegibilidade {
  const porId = new Map<string, Jogador>(
    jogadores.map((j) => [j.id, j] as const),
  )

  const chegaram: ItemChegada[] = []
  for (const presenca of presencas) {
    if (presenca.status !== 'chegou') continue
    const jogador = porId.get(presenca.jogadorId)
    if (jogador) chegaram.push({ jogador, presenca })
  }
  chegaram.sort(porOrdem)

  const escalados = chegaram.filter((i) => i.presenca.timeId !== null)
  const livres = chegaram.filter((i) => i.presenca.timeId === null)

  const empresa = livres.filter((i) => i.jogador.tipo === 'empresa')
  const visitantes = livres.filter((i) => i.jogador.tipo === 'visitante')

  const vagas = Math.max(0, MAX_JOGADORES - escalados.length)

  const titEmpresa = empresa.slice(0, vagas)
  const vagasRestantes = vagas - titEmpresa.length

  const titVisitantes = visitantesLiberados
    ? visitantes.slice(0, vagasRestantes)
    : []

  const espera = [
    ...empresa.slice(vagas),
    ...(visitantesLiberados ? visitantes.slice(vagasRestantes) : []),
  ].sort(porOrdem)

  const titulares = [...escalados, ...titEmpresa, ...titVisitantes].sort(
    porOrdem,
  )

  return {
    titulares,
    espera,
    aguardandoCorte: visitantesLiberados ? [] : visitantes,
    titularesEmpresa: titulares.filter((i) => i.jogador.tipo === 'empresa')
      .length,
    titularesVisitantes: titulares.filter((i) => i.jogador.tipo === 'visitante')
      .length,
  }
}