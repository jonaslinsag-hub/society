import { useMemo } from 'react'
import { montarEntradaPlano, planejarCompletar } from '../regras/rodizio'
import type { MovimentoJogador } from '../regras/rodizio'
import { useSociety } from './useSociety'

// Calcula quem vai subir para completar o time incompleto no próximo jogo.
export function usePlanoRodizio(): { movimentos: MovimentoJogador[] } {
  const jogadores = useSociety((s) => s.jogadores)
  const presencas = useSociety((s) => s.presencas)
  const partidas = useSociety((s) => s.partidas)
  const noite = useSociety((s) => s.noite)
  const horaSimulada = useSociety((s) => s.horaSimulada)
  const campo = useSociety((s) => s.campo)
  const fila = useSociety((s) => s.fila)

  const movimentos = useMemo(() => {
    if (!campo) return []
    return planejarCompletar(
      montarEntradaPlano({
        jogadores,
        presencas,
        partidas,
        noiteId: noite.id,
        horaCorte: noite.horaCorte,
        horaSimulada,
        campo,
        fila,
      }),
    )
  }, [jogadores, presencas, partidas, noite, horaSimulada, campo, fila])

  return { movimentos }
}