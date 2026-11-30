import type { MovimentoJogador } from '../regras/rodizio'
import type { Jogador, Time } from '../tipos'

interface AvisoCompletarProps {
  movimentos: MovimentoJogador[]
  times: Time[]
  jogadores: Jogador[]
}

export default function AvisoCompletar({
  movimentos,
  times,
  jogadores,
}: AvisoCompletarProps) {
  if (movimentos.length === 0) return null

  const timePorId = new Map<string, Time>(times.map((t) => [t.id, t] as const))
  const jogadorPorId = new Map<string, Jogador>(
    jogadores.map((j) => [j.id, j] as const),
  )
  const destinos = [...new Set(movimentos.map((m) => m.paraTimeId))]

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-amber-500/15 p-3 text-amber-200">
      {destinos.map((destino) => (
        <div key={destino}>
          <p className="font-bold">
            ⚠️ {timePorId.get(destino)?.nome} está incompleto. Para jogar, sobem:
          </p>
          {movimentos
            .filter((m) => m.paraTimeId === destino)
            .map((m) => (
              <p key={m.jogadorId} className="text-sm">
                • {jogadorPorId.get(m.jogadorId)?.nome ?? '—'}{' '}
                <span className="text-amber-400/80">
                  (
                  {m.deTimeId
                    ? `sobe do ${timePorId.get(m.deTimeId)?.nome}`
                    : 'chegou depois'}
                  )
                </span>
              </p>
            ))}
        </div>
      ))}
    </div>
  )
}