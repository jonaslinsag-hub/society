import { useEffect, useMemo, useState } from 'react'
import Botao from '../componentes/Botao'
import { useSociety } from '../estado/useSociety'
import { calcularElegibilidade, passouDoCorte } from '../regras/elegibilidade'
import { quantidadeDeTimes, sortearTimes } from '../regras/times'
import { JOGADORES_POR_TIME } from '../tipos'
import type { Jogador } from '../tipos'

function useAgora() {
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 15000)
    return () => clearInterval(t)
  }, [])
  return agora
}

function PilulaJogador({
  jogador,
  selecionado,
  aoTocar,
}: {
  jogador: Jogador
  selecionado: boolean
  aoTocar: () => void
}) {
  return (
    <button
      onClick={aoTocar}
      className={`flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 text-left transition-colors ${
        selecionado
          ? 'bg-lime-400 text-slate-950'
          : 'bg-slate-800 text-slate-50 active:bg-slate-700'
      }`}
    >
      <span className="flex-1 truncate text-lg font-bold">{jogador.nome}</span>
      <span
        className={`rounded-full px-2 py-0.5 text-xs font-bold ${
          jogador.tipo === 'empresa'
            ? 'bg-sky-500/25 text-sky-300'
            : 'bg-amber-500/25 text-amber-300'
        } ${selecionado ? 'bg-slate-950/20 text-slate-950' : ''}`}
      >
        {jogador.tipo === 'empresa' ? 'Empresa' : 'Visitante'}
      </span>
    </button>
  )
}

export default function Times() {
  const jogadores = useSociety((s) => s.jogadores)
  const noite = useSociety((s) => s.noite)
  const presencas = useSociety((s) => s.presencas)
  const times = useSociety((s) => s.times)
  const horaSimulada = useSociety((s) => s.horaSimulada)

  const aplicarSorteio = useSociety((s) => s.aplicarSorteio)
  const desfazerTimes = useSociety((s) => s.desfazerTimes)
  const moverParaTime = useSociety((s) => s.moverParaTime)
  const trocarJogadores = useSociety((s) => s.trocarJogadores)

  const agora = useAgora()
  const [selecionado, setSelecionado] = useState<string | null>(null)

  const liberados = passouDoCorte(noite.horaCorte, horaSimulada, agora)

  const resultado = useMemo(
    () => calcularElegibilidade(jogadores, presencas, liberados),
    [jogadores, presencas, liberados],
  )

  const titulares = resultado.titulares
  const total = titulares.length
  const qtdTimes = quantidadeDeTimes(total)
  const sobram = qtdTimes >= 2 ? total - qtdTimes * JOGADORES_POR_TIME : total
  const jaSorteado = times.length > 0
  const podeSortear = qtdTimes >= 2

  const itemSelecionado = titulares.find((i) => i.jogador.id === selecionado)
  const semTime = titulares.filter((i) => i.presenca.timeId === null)

  function sortear() {
    if (
      jaSorteado &&
      !window.confirm('Sortear de novo? Os times atuais serão desfeitos.')
    ) {
      return
    }
    const r = sortearTimes(titulares.map((i) => i.jogador.id))
    if (!r) return
    aplicarSorteio(r.grupos)
    setSelecionado(null)
  }

  function desfazer() {
    if (window.confirm('Desfazer todos os times?')) {
      desfazerTimes()
      setSelecionado(null)
    }
  }

  function tocar(id: string) {
    if (selecionado === null) {
      setSelecionado(id)
      return
    }
    if (selecionado === id) {
      setSelecionado(null)
      return
    }
    trocarJogadores(selecionado, id)
    setSelecionado(null)
  }

  function mover(timeId: string | null) {
    if (!selecionado) return
    moverParaTime(selecionado, timeId)
    setSelecionado(null)
  }

  return (
    <div className="flex flex-col gap-5">
      {/* ===== Resumo e sorteio ===== */}
      <section className="rounded-3xl bg-slate-900 p-5">
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">
          Titulares
        </p>
        <p className="text-5xl font-black text-lime-400">{total}</p>

        <p className="mt-2 text-sm text-slate-300">
          {podeSortear
            ? `${qtdTimes} times de ${JOGADORES_POR_TIME}${
                sobram > 0
                  ? ` + 1 time incompleto de ${sobram} (completa no rodízio)`
                  : ''
              }`
            : 'Precisa de pelo menos 10 titulares para formar 2 times de 5.'}
        </p>

        <div className="mt-4 flex flex-col gap-2">
          <Botao onClick={sortear} disabled={!podeSortear}>
            {jaSorteado ? '🎲 Sortear de novo' : '🎲 Sortear times'}
          </Botao>
          {jaSorteado && (
            <Botao variante="secundario" onClick={desfazer}>
              Desfazer times
            </Botao>
          )}
        </div>
      </section>

      {/* ===== Barra de seleção ===== */}
      {itemSelecionado && (
        <div className="sticky top-20 z-10 flex flex-col gap-2 rounded-2xl bg-lime-400 p-3 text-slate-950 shadow-lg">
          <p className="font-bold">
            Selecionado: {itemSelecionado.jogador.nome}
          </p>
          <p className="text-sm font-medium">
            Toque em outro jogador para trocar, ou use "Mover para este time".
          </p>
          <div className="flex gap-2">
            {itemSelecionado.presenca.timeId !== null && (
              <button
                onClick={() => mover(null)}
                className="min-h-12 flex-1 rounded-xl bg-slate-950 px-3 text-sm font-bold text-lime-300"
              >
                Tirar do time
              </button>
            )}
            <button
              onClick={() => setSelecionado(null)}
              className="min-h-12 flex-1 rounded-xl bg-slate-950/20 px-3 text-sm font-bold"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* ===== Times ===== */}
      {times.map((time) => {
        const membros = titulares.filter((i) => i.presenca.timeId === time.id)
        const podeReceber =
          itemSelecionado !== undefined &&
          itemSelecionado.presenca.timeId !== time.id &&
          membros.length < JOGADORES_POR_TIME

        return (
          <section
            key={time.id}
            className="flex flex-col gap-2 rounded-3xl bg-slate-900 p-4"
            style={{ borderLeft: `8px solid ${time.cor}` }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold">{time.nome}</h2>
              <span className="rounded-full bg-slate-800 px-3 py-1 text-sm font-bold text-slate-300">
                {membros.length}/{JOGADORES_POR_TIME}
              </span>
            </div>

            {membros.map((i) => (
              <PilulaJogador
                key={i.jogador.id}
                jogador={i.jogador}
                selecionado={selecionado === i.jogador.id}
                aoTocar={() => tocar(i.jogador.id)}
              />
            ))}

            {podeReceber && (
              <button
                onClick={() => mover(time.id)}
                className="min-h-14 rounded-2xl border-2 border-dashed border-lime-400 text-lg font-bold text-lime-400 active:bg-lime-400/10"
              >
                ➡️ Mover para este time
              </button>
            )}
          </section>
        )
      })}

      {/* ===== Sem time ===== */}
      {jaSorteado && semTime.length > 0 && (
        <section className="flex flex-col gap-2 rounded-3xl border border-dashed border-slate-700 p-4">
          <h2 className="text-lg font-extrabold text-slate-200">
            Sem time ({semTime.length})
          </h2>
          <p className="text-sm text-slate-400">
            Chegaram depois do sorteio. Entram para completar o time incompleto.
          </p>
          {semTime.map((i) => (
            <PilulaJogador
              key={i.jogador.id}
              jogador={i.jogador}
              selecionado={selecionado === i.jogador.id}
              aoTocar={() => tocar(i.jogador.id)}
            />
          ))}
        </section>
      )}
    </div>
  )
}