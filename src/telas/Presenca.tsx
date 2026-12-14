import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import Botao from '../componentes/Botao'
import { useSociety } from '../estado/useSociety'
import { calcularElegibilidade, passouDoCorte } from '../regras/elegibilidade'
import type { ItemChegada } from '../regras/elegibilidade'
import { MAX_JOGADORES } from '../tipos'
import type { Jogador, MotivoSaida, TipoJogador } from '../tipos'
import { horaBrasilia, horaCurtaBrasilia } from '../util/tempo'

function useAgora() {
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 15000)
    return () => clearInterval(t)
  }, [])
  return agora
}

const horaCurta = horaCurtaBrasilia

const rotuloMotivo: Record<MotivoSaida, string> = {
  contusao: '🤕 Contusão',
  desistencia: '🚪 Desistência',
  outro: '📌 Outro motivo',
}

async function copiarTexto(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch {
    const campo = document.createElement('textarea')
    campo.value = texto
    campo.style.position = 'fixed'
    campo.style.opacity = '0'
    document.body.appendChild(campo)
    campo.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(campo)
    return ok
  }
}

function Selo({ tipo }: { tipo: TipoJogador }) {
  return tipo === 'empresa' ? (
    <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-xs font-bold text-sky-300">
      Empresa
    </span>
  ) : (
    <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-300">
      Visitante
    </span>
  )
}

function Secao({
  titulo,
  quantidade,
  children,
}: {
  titulo: string
  quantidade: number
  children: ReactNode
}) {
  if (quantidade === 0) return null
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">
        {titulo} ({quantidade})
      </h2>
      {children}
    </section>
  )
}

function Linha({
  jogador,
  esquerda,
  detalhe,
  direita,
}: {
  jogador: Jogador
  esquerda?: ReactNode
  detalhe?: string
  direita?: ReactNode
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-slate-900 p-3">
      {esquerda}
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg font-bold">{jogador.nome}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Selo tipo={jogador.tipo} />
          {detalhe && <span className="text-xs text-slate-400">{detalhe}</span>}
        </div>
      </div>
      {direita}
    </div>
  )
}

function BotaoPequeno({
  children,
  aoClicar,
  rotulo,
}: {
  children: ReactNode
  aoClicar: () => void
  rotulo?: string
}) {
  return (
    <button
      aria-label={rotulo}
      onClick={aoClicar}
      className="min-h-12 rounded-xl bg-slate-800 px-3 text-sm font-semibold text-slate-100 active:bg-slate-700"
    >
      {children}
    </button>
  )
}

function montarTextoWhatsApp(
  data: string,
  titulares: ItemChegada[],
  espera: ItemChegada[],
  aguardando: ItemChegada[],
  confirmados: Jogador[],
  empresa: number,
  visitantes: number,
): string {
  const [, mes, dia] = data.split('-')
  const nome = (j: Jogador) =>
    j.tipo === 'visitante' ? `${j.nome} (visitante)` : j.nome

  const linhas: string[] = [
    `⚽ *Society da Segunda* — ${dia}/${mes} (19:00 às 21:00)`,
    `Vagas: ${titulares.length}/${MAX_JOGADORES} • Empresa: ${empresa} • Visitantes: ${visitantes}`,
  ]

  if (titulares.length) {
    linhas.push('', '*Titulares*')
    titulares.forEach((i, n) => linhas.push(`${n + 1}. ${nome(i.jogador)}`))
  }
  if (aguardando.length) {
    linhas.push('', '*Aguardando liberação (19:20)*')
    aguardando.forEach((i) => linhas.push(`- ${nome(i.jogador)}`))
  }
  if (espera.length) {
    linhas.push('', '*Lista de espera*')
    espera.forEach((i, n) => linhas.push(`${n + 1}. ${nome(i.jogador)}`))
  }
  if (confirmados.length) {
    linhas.push('', '*Confirmados (ainda não chegaram)*')
    confirmados.forEach((j) => linhas.push(`- ${nome(j)}`))
  }
  return linhas.join('\n')
}

export default function Presenca() {
  const jogadores = useSociety((s) => s.jogadores)
  const noite = useSociety((s) => s.noite)
  const presencas = useSociety((s) => s.presencas)
  const horaSimulada = useSociety((s) => s.horaSimulada)

  const adicionarJogador = useSociety((s) => s.adicionarJogador)
  const colocarNaNoite = useSociety((s) => s.colocarNaNoite)
  const marcarChegou = useSociety((s) => s.marcarChegou)
  const desfazerChegada = useSociety((s) => s.desfazerChegada)
  const marcarNaoVai = useSociety((s) => s.marcarNaoVai)
  const retirarComMotivo = useSociety((s) => s.retirarComMotivo)
  const voltarParaConfirmado = useSociety((s) => s.voltarParaConfirmado)
  const removerDaNoite = useSociety((s) => s.removerDaNoite)
  const novaNoite = useSociety((s) => s.novaNoite)
  const definirHoraSimulada = useSociety((s) => s.definirHoraSimulada)

  const agora = useAgora()
  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState<TipoJogador>('empresa')
  const [copiado, setCopiado] = useState(false)
  const [jogadorRetirandoId, setJogadorRetirandoId] = useState<string | null>(
    null,
  )
  const [avisoSubstituicao, setAvisoSubstituicao] = useState<string | null>(
    null,
  )

  const visitantesLiberados = passouDoCorte(
    noite.horaCorte,
    horaSimulada,
    agora,
  )

  const resultado = useMemo(
    () => calcularElegibilidade(jogadores, presencas, visitantesLiberados),
    [jogadores, presencas, visitantesLiberados],
  )

  const porId = useMemo(
    () => new Map<string, Jogador>(jogadores.map((j) => [j.id, j] as const)),
    [jogadores],
  )

  const presencaPorJogador = useMemo(
    () => new Map(presencas.map((p) => [p.jogadorId, p])),
    [presencas],
  )

  const confirmados = useMemo(
    () =>
      presencas
        .filter((p) => p.status === 'confirmado')
        .map((p) => porId.get(p.jogadorId))
        .filter((j): j is Jogador => Boolean(j))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [presencas, porId],
  )

  const naoVao = useMemo(
    () =>
      presencas
        .filter((p) => p.status === 'nao_vai')
        .map((p) => porId.get(p.jogadorId))
        .filter((j): j is Jogador => Boolean(j))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [presencas, porId],
  )

  const foraDaNoite = useMemo(() => {
    const naNoite = new Set(presencas.map((p) => p.jogadorId))
    return jogadores
      .filter((j) => !naNoite.has(j.id))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  }, [jogadores, presencas])

  const totalTitulares = resultado.titulares.length
  const percentual = Math.min(100, (totalTitulares / MAX_JOGADORES) * 100)
  const jogadorRetirando = jogadorRetirandoId
    ? porId.get(jogadorRetirandoId) ?? null
    : null

  function confirmarRetirada(motivo: MotivoSaida) {
    if (!jogadorRetirando) return
    const quemSubiu = retirarComMotivo(jogadorRetirando.id, motivo)
    setAvisoSubstituicao(
      quemSubiu
        ? `${jogadorRetirando.nome} retirado (${rotuloMotivo[motivo]}). Subiu: ${quemSubiu}.`
        : `${jogadorRetirando.nome} retirado (${rotuloMotivo[motivo]}).`,
    )
    setJogadorRetirandoId(null)
  }

  function aoAdicionar(e: FormEvent) {
    e.preventDefault()
    adicionarJogador(nome, tipo)
    setNome('')
  }

  async function aoCopiar() {
    const texto = montarTextoWhatsApp(
      noite.data,
      resultado.titulares,
      resultado.espera,
      resultado.aguardandoCorte,
      confirmados,
      resultado.titularesEmpresa,
      resultado.titularesVisitantes,
    )
    const ok = await copiarTexto(texto)
    setCopiado(ok)
    setTimeout(() => setCopiado(false), 2500)
  }

  function aoNovaNoite() {
    if (
      window.confirm(
        'Começar uma nova noite? A lista de presença atual será apagada.',
      )
    ) {
      novaNoite()
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {avisoSubstituicao && (
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-lime-400/20 px-4 py-3 text-sm font-bold text-lime-200">
          <span>{avisoSubstituicao}</span>
          <button
            onClick={() => setAvisoSubstituicao(null)}
            className="rounded-lg bg-slate-900 px-2 py-1 text-xs text-slate-300"
          >
            OK
          </button>
        </div>
      )}

      {jogadorRetirando && (
        <section className="flex flex-col gap-3 rounded-3xl border-2 border-amber-400 bg-slate-900 p-4">
          <p className="text-base font-extrabold text-amber-300">
            Retirar {jogadorRetirando.nome} — qual foi o motivo?
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              onClick={() => confirmarRetirada('contusao')}
              className="min-h-12 rounded-2xl bg-red-500/20 px-3 text-sm font-bold text-red-200 active:bg-red-500/30"
            >
              🤕 Contusão
            </button>
            <button
              onClick={() => confirmarRetirada('desistencia')}
              className="min-h-12 rounded-2xl bg-amber-500/20 px-3 text-sm font-bold text-amber-200 active:bg-amber-500/30"
            >
              🚪 Desistência / Saiu
            </button>
            <button
              onClick={() => confirmarRetirada('outro')}
              className="min-h-12 rounded-2xl bg-slate-800 px-3 text-sm font-bold text-slate-200 active:bg-slate-700"
            >
              📌 Outro
            </button>
          </div>
          <button
            onClick={() => setJogadorRetirandoId(null)}
            className="min-h-11 rounded-2xl bg-slate-800 text-sm font-semibold text-slate-400"
          >
            Cancelar
          </button>
        </section>
      )}

      {/* ===== Painel de vagas ===== */}
      <section className="rounded-3xl bg-slate-900 p-5">
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">
          Vagas preenchidas
        </p>
        <p className="text-xs text-slate-500">
          🕒 Horário de Brasília: {horaSimulada ?? horaBrasilia(agora)}
          {horaSimulada ? ' (teste)' : ''}
        </p>
        <p className="text-6xl font-black text-lime-400">
          {totalTitulares}
          <span className="text-3xl text-slate-500"> / {MAX_JOGADORES}</span>
        </p>

        <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-lime-400 transition-all"
            style={{ width: `${percentual}%` }}
          />
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-slate-800 p-3">
            <p className="text-2xl font-extrabold text-sky-300">
              {resultado.titularesEmpresa}
            </p>
            <p className="text-xs text-slate-400">Empresa</p>
          </div>
          <div className="rounded-2xl bg-slate-800 p-3">
            <p className="text-2xl font-extrabold text-amber-300">
              {resultado.titularesVisitantes}
            </p>
            <p className="text-xs text-slate-400">Visitantes</p>
          </div>
          <div className="rounded-2xl bg-slate-800 p-3">
            <p className="text-2xl font-extrabold text-slate-200">
              {resultado.espera.length}
            </p>
            <p className="text-xs text-slate-400">Espera</p>
          </div>
        </div>

        <p
          className={`mt-4 rounded-xl px-3 py-2 text-sm font-semibold ${
            visitantesLiberados
              ? 'bg-lime-400/15 text-lime-300'
              : 'bg-amber-500/15 text-amber-300'
          }`}
        >
          {visitantesLiberados
            ? `✅ Visitantes liberados (corte ${noite.horaCorte})`
            : `🔒 Visitantes entram a partir das ${noite.horaCorte}`}
        </p>

        <Botao className="mt-4 w-full" onClick={aoCopiar}>
          {copiado ? '✅ Copiado!' : '📋 Copiar lista para o WhatsApp'}
        </Botao>
      </section>

      {/* ===== Adicionar jogador ===== */}
      <section className="flex flex-col gap-3 rounded-3xl bg-slate-900 p-5">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">
          Adicionar à noite
        </h2>
        <form onSubmit={aoAdicionar} className="flex flex-col gap-3">
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value.toLocaleUpperCase('pt-BR'))}
            placeholder="NOME DO JOGADOR"
            autoCapitalize="characters"
            className="min-h-14 rounded-2xl bg-slate-800 px-4 text-lg uppercase text-slate-50 placeholder:text-slate-500 focus:outline-2 focus:outline-lime-400"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTipo('empresa')}
              className={`min-h-14 rounded-2xl text-lg font-bold ${
                tipo === 'empresa'
                  ? 'bg-sky-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              Empresa
            </button>
            <button
              type="button"
              onClick={() => setTipo('visitante')}
              className={`min-h-14 rounded-2xl text-lg font-bold ${
                tipo === 'visitante'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              Visitante
            </button>
          </div>
          <Botao type="submit" disabled={!nome.trim()}>
            ➕ Adicionar
          </Botao>
        </form>

        {foraDaNoite.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-xs text-slate-400">
              Já cadastrados (toque para adicionar):
            </p>
            <div className="flex flex-wrap gap-2">
              {foraDaNoite.map((j) => (
                <button
                  key={j.id}
                  onClick={() => colocarNaNoite(j.id)}
                  className="min-h-11 rounded-full bg-slate-800 px-4 text-sm font-semibold active:bg-slate-700"
                >
                  + {j.nome}
                  {j.tipo === 'visitante' ? ' (V)' : ''}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ===== Listas ===== */}
      <Secao
        titulo="Confirmados — ainda não chegaram"
        quantidade={confirmados.length}
      >
        {confirmados.map((j) => (
          <Linha
            key={j.id}
            jogador={j}
            direita={
              <div className="flex items-center gap-2">
                <button
                  aria-label="Não vai"
                  onClick={() => marcarNaoVai(j.id)}
                  className="min-h-14 w-14 rounded-2xl bg-slate-800 text-xl active:bg-slate-700"
                >
                  ✕
                </button>
                <Botao onClick={() => marcarChegou(j.id)}>Chegou</Botao>
              </div>
            }
          />
        ))}
      </Secao>

      <Secao titulo="Titulares" quantidade={resultado.titulares.length}>
        {resultado.titulares.map((i, n) => (
          <Linha
            key={i.jogador.id}
            jogador={i.jogador}
            detalhe={`chegou ${horaCurta(i.presenca.chegouEm)}`}
            esquerda={
              <span className="flex size-10 items-center justify-center rounded-full bg-lime-400 text-lg font-black text-slate-950">
                {n + 1}
              </span>
            }
            direita={
              <div className="flex items-center gap-2">
                <BotaoPequeno
                  rotulo="Retirar jogador e informar motivo"
                  aoClicar={() => setJogadorRetirandoId(i.jogador.id)}
                >
                  Retirar
                </BotaoPequeno>
                <BotaoPequeno aoClicar={() => desfazerChegada(i.jogador.id)}>
                  Desfazer
                </BotaoPequeno>
              </div>
            }
          />
        ))}
      </Secao>

      <Secao
        titulo={`Aguardando liberação das ${noite.horaCorte}`}
        quantidade={resultado.aguardandoCorte.length}
      >
        {resultado.aguardandoCorte.map((i) => (
          <Linha
            key={i.jogador.id}
            jogador={i.jogador}
            detalhe={`chegou ${horaCurta(i.presenca.chegouEm)}`}
            direita={
              <div className="flex items-center gap-2">
                <BotaoPequeno
                  aoClicar={() => setJogadorRetirandoId(i.jogador.id)}
                >
                  Retirar
                </BotaoPequeno>
                <BotaoPequeno aoClicar={() => desfazerChegada(i.jogador.id)}>
                  Desfazer
                </BotaoPequeno>
              </div>
            }
          />
        ))}
      </Secao>

      <Secao titulo="Lista de espera" quantidade={resultado.espera.length}>
        {resultado.espera.map((i, n) => (
          <Linha
            key={i.jogador.id}
            jogador={i.jogador}
            detalhe={`chegou ${horaCurta(i.presenca.chegouEm)}`}
            esquerda={
              <span className="flex size-10 items-center justify-center rounded-full bg-slate-700 text-lg font-black">
                {n + 1}
              </span>
            }
            direita={
              <div className="flex items-center gap-2">
                <BotaoPequeno
                  aoClicar={() => setJogadorRetirandoId(i.jogador.id)}
                >
                  Retirar
                </BotaoPequeno>
                <BotaoPequeno aoClicar={() => desfazerChegada(i.jogador.id)}>
                  Desfazer
                </BotaoPequeno>
              </div>
            }
          />
        ))}
      </Secao>

      <Secao titulo="Não vão" quantidade={naoVao.length}>
        {naoVao.map((j) => {
          const p = presencaPorJogador.get(j.id)
          const detalheMotivo = p?.motivoSaida
            ? rotuloMotivo[p.motivoSaida]
            : undefined
          return (
            <Linha
              key={j.id}
              jogador={j}
              detalhe={detalheMotivo}
              direita={
                <div className="flex gap-2">
                  <BotaoPequeno aoClicar={() => voltarParaConfirmado(j.id)}>
                    Voltar
                  </BotaoPequeno>
                  <BotaoPequeno
                    rotulo="Remover da noite"
                    aoClicar={() => removerDaNoite(j.id)}
                  >
                    🗑️
                  </BotaoPequeno>
                </div>
              }
            />
          )
        })}
      </Secao>

      {/* ===== Ferramentas ===== */}
      <section className="flex flex-col gap-3 rounded-3xl border border-slate-800 p-4">
        <details>
          <summary className="min-h-11 cursor-pointer text-sm font-semibold text-slate-400">
            🧪 Horário de teste (simular antes/depois das {noite.horaCorte})
          </summary>
          <div className="mt-3 flex items-center gap-2">
            <input
              type="time"
              value={horaSimulada ?? ''}
              onChange={(e) => definirHoraSimulada(e.target.value || null)}
              className="min-h-12 flex-1 rounded-xl bg-slate-800 px-3 text-lg"
            />
            <BotaoPequeno aoClicar={() => definirHoraSimulada(null)}>
              Usar hora real
            </BotaoPequeno>
          </div>
        </details>

        <Botao variante="perigo" onClick={aoNovaNoite}>
          🔄 Nova noite
        </Botao>
      </section>
    </div>
  )
}