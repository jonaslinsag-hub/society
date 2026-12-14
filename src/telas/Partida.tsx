import { useEffect, useMemo, useState } from 'react'
import AvisoCompletar from '../componentes/AvisoCompletar'
import Botao from '../componentes/Botao'
import { usePlanoRodizio } from '../estado/usePlanoRodizio'
import { useSociety } from '../estado/useSociety'
import {
  formatarRelogio,
  segundosNoRelogio,
  tempoAcabou,
} from '../regras/partida'
import { contarTimesCompletos } from '../regras/rodizio'
import type { Jogador, Partida as PartidaTipo } from '../tipos'

const OPCOES_DURACAO: { rotulo: string; seg: number | null }[] = [
  { rotulo: '5 min', seg: 300 },
  { rotulo: '7 min', seg: 420 },
  { rotulo: '10 min', seg: 600 },
  { rotulo: 'Livre', seg: null },
]

function useRelogio() {
  const [agoraMs, setAgoraMs] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setAgoraMs(Date.now()), 250)
    return () => clearInterval(t)
  }, [])
  return agoraMs
}

function EscolhaDuracao({
  valor,
  aoEscolher,
}: {
  valor: number | null
  aoEscolher: (seg: number | null) => void
}) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {OPCOES_DURACAO.map((o) => (
        <button
          key={o.rotulo}
          onClick={() => aoEscolher(o.seg)}
          className={`min-h-12 rounded-xl text-sm font-bold ${
            valor === o.seg
              ? 'bg-lime-400 text-slate-950'
              : 'bg-slate-800 text-slate-200 active:bg-slate-700'
          }`}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  )
}

export default function Partida() {
  const jogadores = useSociety((s) => s.jogadores)
  const noite = useSociety((s) => s.noite)
  const presencas = useSociety((s) => s.presencas)
  const times = useSociety((s) => s.times)
  const campo = useSociety((s) => s.campo)
  const partidas = useSociety((s) => s.partidas)
  const gols = useSociety((s) => s.gols)

  const iniciarRodizio = useSociety((s) => s.iniciarRodizio)
  const iniciarProximoJogo = useSociety((s) => s.iniciarProximoJogo)
  const iniciarCronometro = useSociety((s) => s.iniciarCronometro)
  const pausarCronometro = useSociety((s) => s.pausarCronometro)
  const zerarCronometro = useSociety((s) => s.zerarCronometro)
  const adicionarAcrescimo = useSociety((s) => s.adicionarAcrescimo)
  const definirDuracao = useSociety((s) => s.definirDuracao)
  const definirGoleiro = useSociety((s) => s.definirGoleiro)
  const registrarGol = useSociety((s) => s.registrarGol)
  const desfazerUltimoGol = useSociety((s) => s.desfazerUltimoGol)
  const encerrarPartida = useSociety((s) => s.encerrarPartida)
  const cancelarPartida = useSociety((s) => s.cancelarPartida)

  const { movimentos } = usePlanoRodizio()
  const agoraMs = useRelogio()

  const [duracaoNova, setDuracaoNova] = useState<number | null>(600)
  const [escolhendoGol, setEscolhendoGol] = useState<'A' | 'B' | null>(null)
  const [escolhendoSaida, setEscolhendoSaida] = useState(false)

  const porId = useMemo(
    () => new Map<string, Jogador>(jogadores.map((j) => [j.id, j] as const)),
    [jogadores],
  )

  const daNoite = partidas.filter((p) => p.noiteId === noite.id)
  const atual: PartidaTipo | null =
    daNoite.find((p) => p.status !== 'encerrada') ?? null
  const encerradas = daNoite.filter((p) => p.status === 'encerrada')

  const totalCompletos = useMemo(
    () => contarTimesCompletos(times, presencas),
    [times, presencas],
  )

  const idAtual = atual?.id ?? null
  const deveParar = atual
    ? atual.iniciadoEmMs !== null && tempoAcabou(atual, agoraMs)
    : false
  useEffect(() => {
    if (deveParar && idAtual) {
      pausarCronometro(idAtual)
      navigator.vibrate?.([400, 150, 400, 150, 800])
    }
  }, [deveParar, idAtual, pausarCronometro])

  const candidatosGol = useMemo(() => {
    if (!atual) return []
    return presencas
      .filter(
        (p) =>
          p.status === 'chegou' &&
          p.timeId !== null &&
          p.timeId !== atual.timeAId &&
          p.timeId !== atual.timeBId,
      )
      .map((p) => porId.get(p.jogadorId))
      .filter((j): j is Jogador => Boolean(j))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  }, [atual, presencas, porId])

  if (!atual) {
    const timeEsq = campo ? times.find((t) => t.id === campo[0]) : undefined
    const timeDir = campo ? times.find((t) => t.id === campo[1]) : undefined

    return (
      <div className="flex flex-col gap-5">
        {times.length < 2 ? (
          <section className="rounded-3xl border border-dashed border-slate-700 p-6 text-center">
            <p className="text-lg font-bold text-slate-200">
              Sorteie os times primeiro
            </p>
            <p className="mt-1 text-sm text-slate-400">
              Vá na aba Times e toque em "Sortear times".
            </p>
          </section>
        ) : !timeEsq || !timeDir ? (
          <section className="flex flex-col gap-3 rounded-3xl bg-slate-900 p-5 text-center">
            <p className="text-lg font-bold">Rodízio ainda não montado</p>
            <Botao onClick={iniciarRodizio}>🔄 Montar rodízio</Botao>
          </section>
        ) : (
          <section className="flex flex-col gap-4 rounded-3xl bg-slate-900 p-5">
            <h2 className="text-xl font-extrabold">Próximo jogo</h2>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
              <p className="text-2xl font-black" style={{ color: timeEsq.cor }}>
                {timeEsq.nome}
              </p>
              <p className="text-xl font-black text-slate-600">x</p>
              <p className="text-2xl font-black" style={{ color: timeDir.cor }}>
                {timeDir.nome}
              </p>
            </div>

            <AvisoCompletar
              movimentos={movimentos}
              times={times}
              jogadores={jogadores}
            />

            <div className="flex flex-col gap-2">
              <p className="text-sm font-bold uppercase tracking-wide text-slate-400">
                Duração
              </p>
              <EscolhaDuracao valor={duracaoNova} aoEscolher={setDuracaoNova} />
            </div>

            <Botao onClick={() => iniciarProximoJogo(duracaoNova)}>
              ▶ Começar partida
            </Botao>
          </section>
        )}

        {encerradas.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">
              Jogos de hoje ({encerradas.length})
            </h2>
            {encerradas.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 rounded-2xl bg-slate-900 p-3"
              >
                <span
                  className="flex-1 truncate font-bold"
                  style={{ color: p.timeACor }}
                >
                  {p.timeANome}
                </span>
                <span className="rounded-xl bg-slate-800 px-3 py-1 text-xl font-black">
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
          </section>
        )}
      </div>
    )
  }

  const rodando = atual.iniciadoEmMs !== null
  const esgotado = tempoAcabou(atual, agoraMs)
  const seg = segundosNoRelogio(atual, agoraMs)
  const urgente = atual.duracaoSeg !== null && seg <= 60

  const golsDaPartida = gols.filter(
    (g) => g.partidaId === atual.id && !g.desfeito,
  )

  const jogadoresDoLado = (lado: 'A' | 'B'): Jogador[] =>
    (lado === 'A' ? atual.jogadoresAIds : atual.jogadoresBIds)
      .map((id) => porId.get(id))
      .filter((j): j is Jogador => Boolean(j))

  const nomeLado = (lado: 'A' | 'B') =>
    lado === 'A' ? atual.timeANome : atual.timeBNome

  function marcarGol(jogadorId: string) {
    if (!atual || !escolhendoGol) return
    registrarGol(
      atual.id,
      jogadorId,
      escolhendoGol === 'A' ? atual.timeAId : atual.timeBId,
    )
    setEscolhendoGol(null)
  }

  function aoEncerrar() {
    if (!atual) return
    if (atual.golsA === atual.golsB) {
      setEscolhendoSaida(true)
      return
    }
    const venceu = atual.golsA > atual.golsB ? atual.timeANome : atual.timeBNome
    if (
      window.confirm(
        `Encerrar a partida?\n${atual.timeANome} ${atual.golsA} x ${atual.golsB} ${atual.timeBNome}\nGanhou: ${venceu}`,
      )
    ) {
      encerrarPartida(atual.id)
      setEscolhendoGol(null)
    }
  }

  function confirmarEmpate(
    opcoes: { quemSai?: 'A' | 'B'; vencedorPenaltisId?: 'A' | 'B' },
  ) {
    if (!atual) return
    encerrarPartida(atual.id, opcoes)
    setEscolhendoSaida(false)
    setEscolhendoGol(null)
  }

  function aoCancelar() {
    if (!atual) return
    if (window.confirm('Cancelar a partida? Placar e gols dela serão apagados.')) {
      cancelarPartida(atual.id)
      setEscolhendoGol(null)
      setEscolhendoSaida(false)
    }
  }

  const empateCom4OuMais = totalCompletos >= 4

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-3xl bg-slate-900 p-4">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="text-center">
            <p
              className="truncate text-lg font-extrabold"
              style={{ color: atual.timeACor }}
            >
              {atual.timeANome}
            </p>
            <p className="text-7xl font-black">{atual.golsA}</p>
          </div>
          <p className="text-3xl font-black text-slate-600">x</p>
          <div className="text-center">
            <p
              className="truncate text-lg font-extrabold"
              style={{ color: atual.timeBCor }}
            >
              {atual.timeBNome}
            </p>
            <p className="text-7xl font-black">{atual.golsB}</p>
          </div>
        </div>
      </section>

      <section className="rounded-3xl bg-slate-900 p-4">
        <p className="text-center text-xs font-semibold uppercase tracking-wide text-slate-400">
          {atual.duracaoSeg === null ? 'Tempo livre' : 'Tempo restante'}
          {atual.acrescimoSeg > 0
            ? ` • acréscimo +${Math.round(atual.acrescimoSeg / 60)} min`
            : ''}
        </p>
        <p
          className={`text-center text-8xl font-black tabular-nums ${
            esgotado
              ? 'animate-pulse text-red-500'
              : urgente
                ? 'text-red-400'
                : 'text-lime-400'
          }`}
        >
          {formatarRelogio(seg)}
        </p>
        {esgotado && (
          <p className="text-center text-lg font-extrabold text-red-400">
            ⏰ TEMPO ESGOTADO
          </p>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2">
          {rodando ? (
            <Botao
              variante="secundario"
              onClick={() => pausarCronometro(atual.id)}
            >
              ⏸ Pausar
            </Botao>
          ) : (
            <Botao
              onClick={() => iniciarCronometro(atual.id)}
              disabled={esgotado}
            >
              ▶ Iniciar
            </Botao>
          )}
          <Botao
            variante="secundario"
            onClick={() => {
              if (window.confirm('Zerar o cronômetro?')) zerarCronometro(atual.id)
            }}
          >
            ⟲ Zerar
          </Botao>
        </div>

        {atual.duracaoSeg !== null && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              onClick={() => adicionarAcrescimo(atual.id, 60)}
              className="min-h-12 rounded-xl bg-slate-800 font-bold active:bg-slate-700"
            >
              +1 min acréscimo
            </button>
            <button
              onClick={() => adicionarAcrescimo(atual.id, 120)}
              className="min-h-12 rounded-xl bg-slate-800 font-bold active:bg-slate-700"
            >
              +2 min acréscimo
            </button>
          </div>
        )}

        <div className="mt-3">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
            Duração
          </p>
          <EscolhaDuracao
            valor={atual.duracaoSeg}
            aoEscolher={(v) => definirDuracao(atual.id, v)}
          />
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setEscolhendoGol('A')}
            className="min-h-20 rounded-2xl text-lg font-black text-slate-950 active:opacity-80"
            style={{ backgroundColor: atual.timeACor }}
          >
            ⚽ GOL
            <br />
            {atual.timeANome}
          </button>
          <button
            onClick={() => setEscolhendoGol('B')}
            className="min-h-20 rounded-2xl text-lg font-black text-slate-950 active:opacity-80"
            style={{ backgroundColor: atual.timeBCor }}
          >
            ⚽ GOL
            <br />
            {atual.timeBNome}
          </button>
        </div>

        {escolhendoGol && (
          <div className="flex flex-col gap-2 rounded-3xl bg-lime-400 p-4 text-slate-950">
            <p className="text-lg font-extrabold">
              Quem fez o gol do {nomeLado(escolhendoGol)}?
            </p>
            {jogadoresDoLado(escolhendoGol).length === 0 && (
              <p className="text-sm font-medium">
                Esse time não tem jogadores marcados como "Chegou".
              </p>
            )}
            {jogadoresDoLado(escolhendoGol).map((j) => (
              <button
                key={j.id}
                onClick={() => marcarGol(j.id)}
                className="min-h-14 rounded-2xl bg-slate-950 px-4 text-left text-lg font-bold text-lime-300 active:bg-slate-800"
              >
                {j.nome}
              </button>
            ))}
            <button
              onClick={() => setEscolhendoGol(null)}
              className="min-h-12 rounded-2xl bg-slate-950/20 font-bold"
            >
              Cancelar
            </button>
          </div>
        )}

        <Botao
          variante="secundario"
          disabled={golsDaPartida.length === 0}
          onClick={() => desfazerUltimoGol(atual.id)}
        >
          ↩ Desfazer último gol
        </Botao>

        {golsDaPartida.length > 0 && (
          <div className="flex flex-col gap-1 rounded-2xl bg-slate-900 p-3">
            {golsDaPartida.map((g) => (
              <p key={g.id} className="text-sm text-slate-300">
                <span className="font-bold text-lime-400">{g.minuto}'</span>{' '}
                {porId.get(g.jogadorId)?.nome ?? '—'}{' '}
                <span className="text-slate-500">
                  (
                  {g.timeId === atual.timeAId
                    ? atual.timeANome
                    : atual.timeBNome}
                  )
                </span>
              </p>
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3 rounded-3xl bg-slate-900 p-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">
          🧤 Goleiros (opcional, dos times de fora)
        </h2>
        {(['A', 'B'] as const).map((lado) => (
          <label key={lado} className="flex flex-col gap-1">
            <span
              className="text-sm font-bold"
              style={{ color: lado === 'A' ? atual.timeACor : atual.timeBCor }}
            >
              No gol do {nomeLado(lado)}
            </span>
            <select
              value={(lado === 'A' ? atual.goleiroAId : atual.goleiroBId) ?? ''}
              onChange={(e) =>
                definirGoleiro(atual.id, lado, e.target.value || null)
              }
              className="min-h-14 rounded-2xl bg-slate-800 px-3 text-lg text-slate-50"
            >
              <option value="">— ninguém definido —</option>
              {candidatosGol.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.nome}
                </option>
              ))}
            </select>
          </label>
        ))}
      </section>

      {escolhendoSaida ? (
        <section className="flex flex-col gap-2 rounded-3xl bg-amber-400 p-4 text-slate-950">
          {empateCom4OuMais ? (
            <>
              <p className="text-lg font-extrabold">
                Empate com {totalCompletos} times completos — os dois saem!
              </p>
              <p className="text-sm font-medium">
                {atual.timeANome} e {atual.timeBNome} vão para o fim da fila e
                os próximos 2 times entram.
              </p>
              <button
                onClick={() => confirmarEmpate({})}
                className="min-h-14 rounded-2xl bg-slate-950 px-4 text-lg font-bold text-amber-300"
              >
                Confirmar saída dos 2 times
              </button>
            </>
          ) : (
            <>
              <p className="text-lg font-extrabold">
                Empate ({totalCompletos} times) — quem vence nos pênaltis?
              </p>
              <button
                onClick={() =>
                  confirmarEmpate({ vencedorPenaltisId: 'A' })
                }
                className="min-h-14 rounded-2xl bg-slate-950 px-4 text-lg font-bold text-amber-300"
              >
                🎯 {atual.timeANome} vence nos pênaltis
              </button>
              <button
                onClick={() =>
                  confirmarEmpate({ vencedorPenaltisId: 'B' })
                }
                className="min-h-14 rounded-2xl bg-slate-950 px-4 text-lg font-bold text-amber-300"
              >
                🎯 {atual.timeBNome} vence nos pênaltis
              </button>
            </>
          )}
          <button
            onClick={() => setEscolhendoSaida(false)}
            className="min-h-12 rounded-2xl bg-slate-950/20 font-bold"
          >
            Voltar
          </button>
        </section>
      ) : (
        <Botao onClick={aoEncerrar}>🏁 Encerrar partida</Botao>
      )}

      <Botao variante="perigo" onClick={aoCancelar}>
        Cancelar partida
      </Botao>
    </div>
  )
}