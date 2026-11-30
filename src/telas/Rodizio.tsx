import { useMemo } from 'react'
import AvisoCompletar from '../componentes/AvisoCompletar'
import Botao from '../componentes/Botao'
import { usePlanoRodizio } from '../estado/usePlanoRodizio'
import { useSociety } from '../estado/useSociety'
import { JOGADORES_POR_TIME } from '../tipos'
import type { Jogador, Time } from '../tipos'

function CartaoTime({ time, membros }: { time: Time; membros: Jogador[] }) {
  const incompleto = membros.length < JOGADORES_POR_TIME
  return (
    <div
      className="flex flex-col gap-1 rounded-2xl bg-slate-900 p-3"
      style={{ borderLeft: `8px solid ${time.cor}` }}
    >
      <div className="flex items-center justify-between">
        <p className="text-lg font-extrabold">{time.nome}</p>
        <span
          className={`rounded-full px-3 py-1 text-sm font-bold ${
            incompleto
              ? 'bg-amber-500/20 text-amber-300'
              : 'bg-slate-800 text-slate-300'
          }`}
        >
          {membros.length}/{JOGADORES_POR_TIME}
          {incompleto ? ' incompleto' : ''}
        </span>
      </div>
      <p className="text-sm text-slate-400">
        {membros.map((m) => m.nome).join(', ') || 'Sem jogadores'}
      </p>
    </div>
  )
}

export default function Rodizio() {
  const jogadores = useSociety((s) => s.jogadores)
  const presencas = useSociety((s) => s.presencas)
  const times = useSociety((s) => s.times)
  const partidas = useSociety((s) => s.partidas)
  const noite = useSociety((s) => s.noite)
  const campo = useSociety((s) => s.campo)
  const fila = useSociety((s) => s.fila)
  const iniciarRodizio = useSociety((s) => s.iniciarRodizio)

  const { movimentos } = usePlanoRodizio()

  const porId = useMemo(
    () => new Map<string, Jogador>(jogadores.map((j) => [j.id, j] as const)),
    [jogadores],
  )
  const timePorId = useMemo(
    () => new Map<string, Time>(times.map((t) => [t.id, t] as const)),
    [times],
  )

  const membrosDe = (timeId: string): Jogador[] =>
    presencas
      .filter((p) => p.status === 'chegou' && p.timeId === timeId)
      .map((p) => porId.get(p.jogadorId))
      .filter((j): j is Jogador => Boolean(j))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

  const jogoAtivo = partidas.some(
    (p) => p.noiteId === noite.id && p.status !== 'encerrada',
  )

  if (times.length < 2) {
    return (
      <section className="rounded-3xl border border-dashed border-slate-700 p-6 text-center">
        <p className="text-lg font-bold text-slate-200">
          Sorteie os times primeiro
        </p>
        <p className="mt-1 text-sm text-slate-400">
          Vá na aba Times e toque em "Sortear times".
        </p>
      </section>
    )
  }

  if (!campo) {
    return (
      <section className="flex flex-col gap-3 rounded-3xl bg-slate-900 p-5 text-center">
        <p className="text-lg font-bold">Rodízio ainda não montado</p>
        <Botao onClick={iniciarRodizio}>🔄 Montar rodízio</Botao>
      </section>
    )
  }

  const timeA = timePorId.get(campo[0])
  const timeB = timePorId.get(campo[1])

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">
          {jogoAtivo ? '⚽ Em campo agora' : '▶ Próximo jogo'}
        </h2>
        {timeA && <CartaoTime time={timeA} membros={membrosDe(timeA.id)} />}
        {timeB && <CartaoTime time={timeB} membros={membrosDe(timeB.id)} />}

        {!jogoAtivo && (
          <AvisoCompletar
            movimentos={movimentos}
            times={times}
            jogadores={jogadores}
          />
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">
          Fila de espera ({fila.length})
        </h2>
        {fila.length === 0 && (
          <p className="text-sm text-slate-500">Ninguém esperando.</p>
        )}
        {fila.map((id, i) => {
          const time = timePorId.get(id)
          if (!time) return null
          return (
            <div key={id} className="flex items-stretch gap-2">
              <span className="flex w-10 items-center justify-center rounded-2xl bg-slate-800 text-lg font-black text-lime-400">
                {i + 1}º
              </span>
              <div className="flex-1">
                <CartaoTime time={time} membros={membrosDe(id)} />
              </div>
            </div>
          )
        })}
      </section>

      <p className="rounded-2xl bg-slate-900 p-3 text-sm text-slate-400">
        Quem ganha continua. Quem perde vai para o fim da fila. O time
        incompleto é completado por quem espera há mais tempo (e por quem chegou
        depois).
      </p>
    </div>
  )
}