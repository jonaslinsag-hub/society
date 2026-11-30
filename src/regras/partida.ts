import type { Partida } from '../tipos'

export function tempoDecorridoMs(p: Partida, agoraMs: number): number {
  return (
    p.tempoAcumuladoMs + (p.iniciadoEmMs !== null ? agoraMs - p.iniciadoEmMs : 0)
  )
}

// Tempo total da partida em segundos (null = tempo livre)
export function tempoTotalSeg(p: Partida): number | null {
  return p.duracaoSeg === null ? null : p.duracaoSeg + p.acrescimoSeg
}

// Com duração: contagem regressiva. Tempo livre: contagem progressiva.
export function segundosNoRelogio(p: Partida, agoraMs: number): number {
  const decorridoMs = tempoDecorridoMs(p, agoraMs)
  const total = tempoTotalSeg(p)
  if (total === null) return Math.floor(decorridoMs / 1000)
  return Math.max(0, Math.ceil((total * 1000 - decorridoMs) / 1000))
}

export function tempoAcabou(p: Partida, agoraMs: number): boolean {
  const total = tempoTotalSeg(p)
  return total !== null && tempoDecorridoMs(p, agoraMs) >= total * 1000
}

export function formatarRelogio(totalSeg: number): string {
  const min = Math.floor(totalSeg / 60)
  const seg = totalSeg % 60
  return `${String(min).padStart(2, '0')}:${String(seg).padStart(2, '0')}`
}