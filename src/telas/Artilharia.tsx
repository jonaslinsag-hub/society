import { useMemo, useState } from 'react'
import { useSociety } from '../estado/useSociety'
import { calcularRanking } from '../regras/ranking'
import type { Partida } from '../tipos'
import { dataBonita, diaDaSemana } from '../util/tempo'

const medalha = (posicao: number) =>
  posicao === 1 ? '🥇' : posicao === 2 ? '🥈' : posicao === 3 ? '🥉' : `${posicao}º`

const formatarMedia = (n: number) => n.toFixed(2).replace('.', ',')

export default function Artilharia() {
  const jogadores = useSociety((s) => s.jogadores)
  const partidas = useSociety((s) => s.partidas)
  const gols = useSociety((s) => s.gols)
  const noite = useSociety((s) => s.noite)

  const [escopo, setEscopo] = useState<'hoje' | 'geral'>('hoje')

  const ranking = useMemo(
    () =>
      calcularRanking(
        jogadores,
        partidas,
        gols,
        escopo === 'hoje' ? noite.id : null,
      ),
    [jogadores, partidas, gols, noite.id, escopo],
  )

  const historico = useMemo(() => {
    const mapa = new Map<string, Partida[]>()
    for (const p of partidas) {
      if (p.status === 'agendada') continue
      mapa.set(p.noiteId, [...(mapa.get(p.noiteId) ?? []), p])
    }
    return [...mapa.entries()]
      .map(([noiteId, lista]) => {
        const ordenada = [...lista].sort((a, b) =>
          a.criadaEm.localeCompare(b.criadaEm),
        )
        const topo = calcularRanking(jogadores, partidas, gols, noiteId)[0]
        return {
          noiteId,
          data: ordenada[0].data,
          partidas: ordenada,
          artilheiro: topo && topo.gols > 0 ? topo : null,
        }
      })
      .sort((a, b) =>
        b.partidas[0].criadaEm.localeCompare(a.partidas[0].criadaEm),
      )
  }, [jogadores, partidas, gols])

  return (
    <div className="flex flex-col gap-6">
      {/* ===== Ranking ===== */}
      <section className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2">
          {(['hoje', 'geral'] as const).map((e) => (
            <button
              key={e}
              onClick={() => setEscopo(e)}
              className={`min-h-14 rounded-2xl text-lg font-bold ${
                escopo === e
                  ? 'bg-lime-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {e === 'hoje' ? 'Hoje' : 'Geral'}
            </button>
          ))}
        </div>

        {ranking.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-700 p-6 text-center text-slate-400">
            Ainda não há gols nem jogos
            {escopo === 'hoje' ? ' hoje' : ''}.
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {ranking.map((l, i) => (
              <div
                key={l.jogador.id}
                className="flex items-center gap-3 rounded-2xl bg-slate-900 p-3"
              >
                <span className="w-10 text-center text-2xl font-black">
                  {medalha(i + 1)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg font-bold">{l.jogador.nome}</p>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        l.jogador.tipo === 'empresa'
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {l.jogador.tipo === 'empresa' ? 'Empresa' : 'Visitante'}
                    </span>
                    <span className="text-xs text-slate-400">
                      {l.partidas} {l.partidas === 1 ? 'jogo' : 'jogos'} • média{' '}
                      {formatarMedia(l.media)}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-3xl font-black text-lime-400">{l.gols}</p>
                  <p className="text-xs text-slate-400">
                    {l.gols === 1 ? 'gol' : 'gols'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ===== Histórico das segundas ===== */}
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">
          Histórico das segundas
        </h2>

        {historico.length === 0 && (
          <p className="text-sm text-slate-500">Nenhuma partida registrada.</p>
        )}

        {historico.map((n) => (
          <div
            key={n.noiteId}
            className="flex flex-col gap-2 rounded-3xl bg-slate-900 p-4"
          >
            <div>
              <p className="text-lg font-extrabold capitalize">
                {diaDaSemana(n.data)} • {dataBonita(n.data)}
              </p>
              {n.artilheiro && (
                <p className="text-sm text-lime-400">
                  🥇 Artilheiro: {n.artilheiro.jogador.nome} ({n.artilheiro.gols}{' '}
                  {n.artilheiro.gols === 1 ? 'gol' : 'gols'})
                </p>
              )}
            </div>

            {n.partidas.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-slate-800 p-2 text-sm"
              >
                <span
                  className="flex-1 truncate font-bold"
                  style={{ color: p.timeACor }}
                >
                  {p.timeANome}
                </span>
                <span className="rounded-lg bg-slate-950 px-2 py-1 font-black">
                  {p.golsA} x {p.golsB}
                </span>
                <span
                  className="flex-1 truncate text-right font-bold"
                  style={{ color: p.timeBCor }}
                >
                  {p.timeBNome}
                </span>
              </div>
            ))}
          </div>
        ))}
      </section>
    </div>
  )
}