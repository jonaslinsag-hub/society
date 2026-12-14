// ===== Modelo de dados do Society da Segunda =====

export type TipoJogador = 'empresa' | 'visitante'

export type StatusPresenca =
  | 'confirmado' // confirmou no WhatsApp
  | 'chegou' // chegou ao campo
  | 'espera' // passou do teto de 25
  | 'nao_vai'

export type MotivoSaida = 'contusao' | 'desistencia' | 'outro'

export type StatusNoite = 'aberta' | 'em_andamento' | 'encerrada'

export type StatusPartida = 'agendada' | 'em_andamento' | 'encerrada'

export interface Jogador {
  id: string
  nome: string
  tipo: TipoJogador
}

export interface Noite {
  id: string
  data: string // AAAA-MM-DD
  horaCorte: string // "19:20"
  duracaoPartidaMin: number | null // null = tempo livre
  status: StatusNoite
}

export interface Presenca {
  noiteId: string
  jogadorId: string
  status: StatusPresenca
  chegouEm: string | null // ISO date-time
  ordemChegada: number | null
  timeId: string | null // null = ainda sem time
  motivoSaida?: MotivoSaida | null
  substituidoPorId?: string | null
}

export interface Time {
  id: string
  noiteId: string
  nome: string
  cor: string
  ordem: number // 1 a 5
}

export interface Partida {
  id: string
  noiteId: string
  data: string // AAAA-MM-DD da noite
  fase: string // ex.: "Jogo 1"
  timeAId: string
  timeBId: string
  // cópia dos nomes/cores/jogadores no momento do jogo (para o histórico)
  timeANome: string
  timeBNome: string
  timeACor: string
  timeBCor: string
  jogadoresAIds: string[]
  jogadoresBIds: string[]
  golsA: number
  golsB: number
  duracaoSeg: number | null // null = tempo livre
  acrescimoSeg: number
  tempoAcumuladoMs: number // tempo já corrido (cronômetro pausado)
  iniciadoEmMs: number | null // quando o cronômetro foi retomado (null = parado)
  status: StatusPartida
  goleiroAId: string | null // jogador de time de fora, opcional
  goleiroBId: string | null
  criadaEm: string
}

export interface Gol {
  id: string
  partidaId: string
  jogadorId: string
  timeId: string
  minuto: number
  desfeito: boolean
}

// ===== Constantes das regras =====
export const JOGADORES_POR_TIME = 5 // só linha, sem goleiro
export const MAX_TIMES = 5
export const MAX_JOGADORES = JOGADORES_POR_TIME * MAX_TIMES // 25
export const HORA_CORTE_PADRAO = '19:20'

// ===== Abas =====
export type AbaId = 'presenca' | 'times' | 'chaveamento' | 'partida' | 'artilharia'