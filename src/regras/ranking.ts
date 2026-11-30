import type { Gol, Jogador, Partida } from '../tipos'

export interface LinhaRanking {
  jogador: Jogador
  gols: number
  partidas: number
  media: number
}

// noiteId = null calcula o ranking geral (todas as segundas).
export function calcularRanking(
  jogadores: Jogador[],
  partidas: Partida[],
  gols: Gol[],
  noiteId: string | null,
): LinhaRanking[] {
  const validas = partidas.filter(
    (p) => p.status !== 'agendada' && (noiteId === null || p.noiteId === noiteId),
  )
  const idsValidas = new Set(validas.map((p) => p.id))

  const golsPor = new Map<string, number>()
  for (const g of gols) {
    if (g.desfeito || !idsValidas.has(g.partidaId)) continue
    golsPor.set(g.jogadorId, (golsPor.get(g.jogadorId) ?? 0) + 1)
  }

  const jogosPor = new Map<string, number>()
  for (const p of validas) {
    for (const id of [...p.jogadoresAIds, ...p.jogadoresBIds]) {
      jogosPor.set(id, (jogosPor.get(id) ?? 0) + 1)
    }
  }

  return jogadores
    .map((jogador) => {
      const g = golsPor.get(jogador.id) ?? 0
      const n = jogosPor.get(jogador.id) ?? 0
      return { jogador, gols: g, partidas: n, media: n > 0 ? g / n : 0 }
    })
    .filter((l) => l.gols > 0 || l.partidas > 0)
    .sort(
      (a, b) =>
        b.gols - a.gols ||
        b.media - a.media ||
        a.jogador.nome.localeCompare(b.jogador.nome, 'pt-BR'),
    )
}