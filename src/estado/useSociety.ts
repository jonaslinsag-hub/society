import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { HORA_CORTE_PADRAO } from '../tipos'
import type {
  Gol,
  Jogador,
  Noite,
  Partida,
  Presenca,
  Time,
  TipoJogador,
} from '../tipos'
import { tempoDecorridoMs } from '../regras/partida'
import {
  aplicarMovimentos,
  aposPartida,
  montarEntradaPlano,
  planejarCompletar,
} from '../regras/rodizio'
import { TIMES_PADRAO } from '../regras/times'
import { dataBrasilia, isoDeBrasilia } from '../util/tempo'

// crypto.randomUUID não existe em http fora do localhost, então uso este gerador.
const novoId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

function criarNoite(): Noite {
  return {
    id: novoId(),
    data: dataBrasilia(),
    horaCorte: HORA_CORTE_PADRAO,
    duracaoPartidaMin: 10,
    status: 'aberta',
  }
}

function presencaNova(noiteId: string, jogadorId: string): Presenca {
  return {
    noiteId,
    jogadorId,
    status: 'confirmado',
    chegouEm: null,
    ordemChegada: null,
    timeId: null,
  }
}

// Se houver horário de teste, o "chegou em" usa esse horário (Brasília).
function momentoDaChegada(noite: Noite, horaSimulada: string | null): string {
  if (horaSimulada) return isoDeBrasilia(noite.data, horaSimulada)
  return new Date().toISOString()
}

const mapPartida = (
  partidas: Partida[],
  id: string,
  fn: (p: Partida) => Partida,
): Partida[] => partidas.map((p) => (p.id === id ? fn(p) : p))

function montarPartida(
  noite: Noite,
  quantasNaNoite: number,
  a: Time,
  b: Time,
  presencas: Presenca[],
  duracaoSeg: number | null,
): Partida {
  const idsDoTime = (timeId: string) =>
    presencas
      .filter((p) => p.status === 'chegou' && p.timeId === timeId)
      .map((p) => p.jogadorId)

  return {
    id: novoId(),
    noiteId: noite.id,
    data: noite.data,
    fase: `Jogo ${quantasNaNoite + 1}`,
    timeAId: a.id,
    timeBId: b.id,
    timeANome: a.nome,
    timeBNome: b.nome,
    timeACor: a.cor,
    timeBCor: b.cor,
    jogadoresAIds: idsDoTime(a.id),
    jogadoresBIds: idsDoTime(b.id),
    golsA: 0,
    golsB: 0,
    duracaoSeg,
    acrescimoSeg: 0,
    tempoAcumuladoMs: 0,
    iniciadoEmMs: Date.now(),
    status: 'em_andamento',
    goleiroAId: null,
    goleiroBId: null,
    criadaEm: new Date().toISOString(),
  }
}

interface Estado {
  jogadores: Jogador[]
  noite: Noite
  presencas: Presenca[]
  times: Time[]
  campo: [string, string] | null // times do jogo atual / próximo jogo
  fila: string[] // times esperando, na ordem
  partidas: Partida[]
  gols: Gol[]
  horaSimulada: string | null

  adicionarJogador: (nome: string, tipo: TipoJogador) => void
  colocarNaNoite: (jogadorId: string) => void
  marcarChegou: (jogadorId: string) => void
  desfazerChegada: (jogadorId: string) => void
  marcarNaoVai: (jogadorId: string) => void
  voltarParaConfirmado: (jogadorId: string) => void
  removerDaNoite: (jogadorId: string) => void
  novaNoite: () => void
  definirHoraSimulada: (hora: string | null) => void

  // Times
  aplicarSorteio: (grupos: string[][]) => void
  desfazerTimes: () => void
  moverParaTime: (jogadorId: string, timeId: string | null) => void
  trocarJogadores: (idA: string, idB: string) => void

  // Rodízio e partida
  iniciarRodizio: () => void
  iniciarProximoJogo: (duracaoSeg: number | null) => void
  iniciarCronometro: (partidaId: string) => void
  pausarCronometro: (partidaId: string) => void
  zerarCronometro: (partidaId: string) => void
  adicionarAcrescimo: (partidaId: string, seg: number) => void
  definirDuracao: (partidaId: string, seg: number | null) => void
  definirGoleiro: (
    partidaId: string,
    lado: 'A' | 'B',
    jogadorId: string | null,
  ) => void
  registrarGol: (partidaId: string, jogadorId: string, timeId: string) => void
  desfazerUltimoGol: (partidaId: string) => void
  encerrarPartida: (partidaId: string, quemSai?: 'A' | 'B') => void
  cancelarPartida: (partidaId: string) => void
}

export const useSociety = create<Estado>()(
  persist(
    (set) => ({
      jogadores: [],
      noite: criarNoite(),
      presencas: [],
      times: [],
      campo: null,
      fila: [],
      partidas: [],
      gols: [],
      horaSimulada: null,

      adicionarJogador: (nome, tipo) =>
        set((s) => {
          const limpo = nome.trim().toLocaleUpperCase('pt-BR')
          if (!limpo) return s

          const existente = s.jogadores.find(
            (j) => j.nome.toLocaleUpperCase('pt-BR') === limpo,
          )
          const jogador: Jogador = existente ?? {
            id: novoId(),
            nome: limpo,
            tipo,
          }
          const jogadores = existente ? s.jogadores : [...s.jogadores, jogador]

          if (s.presencas.some((p) => p.jogadorId === jogador.id)) {
            return { jogadores }
          }
          return {
            jogadores,
            presencas: [...s.presencas, presencaNova(s.noite.id, jogador.id)],
          }
        }),

      colocarNaNoite: (jogadorId) =>
        set((s) => {
          if (s.presencas.some((p) => p.jogadorId === jogadorId)) return s
          return {
            presencas: [...s.presencas, presencaNova(s.noite.id, jogadorId)],
          }
        }),

      marcarChegou: (jogadorId) =>
        set((s) => {
          const atual = s.presencas.find((p) => p.jogadorId === jogadorId)
          if (!atual || atual.status === 'chegou') return s

          const maiorOrdem = s.presencas.reduce(
            (maior, p) => Math.max(maior, p.ordemChegada ?? 0),
            0,
          )
          const chegouEm = momentoDaChegada(s.noite, s.horaSimulada)

          return {
            presencas: s.presencas.map((p) =>
              p.jogadorId === jogadorId
                ? {
                    ...p,
                    status: 'chegou',
                    chegouEm,
                    ordemChegada: maiorOrdem + 1,
                  }
                : p,
            ),
          }
        }),

      desfazerChegada: (jogadorId) =>
        set((s) => ({
          presencas: s.presencas.map((p) =>
            p.jogadorId === jogadorId
              ? {
                  ...p,
                  status: 'confirmado',
                  chegouEm: null,
                  ordemChegada: null,
                  timeId: null,
                }
              : p,
          ),
        })),

      marcarNaoVai: (jogadorId) =>
        set((s) => ({
          presencas: s.presencas.map((p) =>
            p.jogadorId === jogadorId
              ? {
                  ...p,
                  status: 'nao_vai',
                  chegouEm: null,
                  ordemChegada: null,
                  timeId: null,
                }
              : p,
          ),
        })),

      voltarParaConfirmado: (jogadorId) =>
        set((s) => ({
          presencas: s.presencas.map((p) =>
            p.jogadorId === jogadorId ? { ...p, status: 'confirmado' } : p,
          ),
        })),

      removerDaNoite: (jogadorId) =>
        set((s) => ({
          presencas: s.presencas.filter((p) => p.jogadorId !== jogadorId),
        })),

      // Partidas e gols ficam guardados (histórico e ranking geral).
      novaNoite: () =>
        set((s) => ({
          noite: criarNoite(),
          presencas: [],
          times: [],
          campo: null,
          fila: [],
          horaSimulada: null,
          partidas: s.partidas
            .filter((p) => p.status !== 'agendada')
            .map(
              (p): Partida =>
                p.status === 'encerrada'
                  ? p
                  : {
                      ...p,
                      tempoAcumuladoMs: tempoDecorridoMs(p, Date.now()),
                      iniciadoEmMs: null,
                      status: 'encerrada',
                    },
            ),
        })),

      definirHoraSimulada: (hora) => set({ horaSimulada: hora }),

      // ===== Times =====
      aplicarSorteio: (grupos) =>
        set((s) => {
          const times: Time[] = grupos.map((_, i) => ({
            id: novoId(),
            noiteId: s.noite.id,
            nome: TIMES_PADRAO[i].nome,
            cor: TIMES_PADRAO[i].cor,
            ordem: i + 1,
          }))

          const timeDoJogador = new Map<string, string>()
          grupos.forEach((grupo, i) => {
            grupo.forEach((id) => timeDoJogador.set(id, times[i].id))
          })

          const campo: [string, string] | null =
            times.length >= 2 ? [times[0].id, times[1].id] : null

          return {
            times,
            campo,
            fila: times.slice(2).map((t) => t.id),
            presencas: s.presencas.map((p) => ({
              ...p,
              timeId: timeDoJogador.get(p.jogadorId) ?? null,
            })),
          }
        }),

      desfazerTimes: () =>
        set((s) => ({
          times: [],
          campo: null,
          fila: [],
          presencas: s.presencas.map((p) => ({ ...p, timeId: null })),
        })),

      moverParaTime: (jogadorId, timeId) =>
        set((s) => ({
          presencas: s.presencas.map((p) =>
            p.jogadorId === jogadorId ? { ...p, timeId } : p,
          ),
        })),

      trocarJogadores: (idA, idB) =>
        set((s) => {
          const a = s.presencas.find((p) => p.jogadorId === idA)
          const b = s.presencas.find((p) => p.jogadorId === idB)
          if (!a || !b) return s
          return {
            presencas: s.presencas.map((p) => {
              if (p.jogadorId === idA) return { ...p, timeId: b.timeId }
              if (p.jogadorId === idB) return { ...p, timeId: a.timeId }
              return p
            }),
          }
        }),

      // ===== Rodízio e partida =====
      // Para noites que já tinham times antes do rodízio existir.
      iniciarRodizio: () =>
        set((s) => {
          if (s.times.length < 2) return s
          return {
            campo: [s.times[0].id, s.times[1].id] as [string, string],
            fila: s.times.slice(2).map((t) => t.id),
          }
        }),

      // Completa o time incompleto e começa o jogo entre os times do campo.
      iniciarProximoJogo: (duracaoSeg) =>
        set((s) => {
          if (!s.campo) return s
          if (
            s.partidas.some(
              (p) => p.noiteId === s.noite.id && p.status !== 'encerrada',
            )
          ) {
            return s
          }

          const [idA, idB] = s.campo
          const a = s.times.find((t) => t.id === idA)
          const b = s.times.find((t) => t.id === idB)
          if (!a || !b) return s

          const movimentos = planejarCompletar(
            montarEntradaPlano({
              jogadores: s.jogadores,
              presencas: s.presencas,
              partidas: s.partidas,
              noiteId: s.noite.id,
              horaCorte: s.noite.horaCorte,
              horaSimulada: s.horaSimulada,
              campo: s.campo,
              fila: s.fila,
            }),
          )
          const presencas = aplicarMovimentos(s.presencas, movimentos)
          const quantas = s.partidas.filter(
            (p) => p.noiteId === s.noite.id,
          ).length

          return {
            presencas,
            partidas: [
              ...s.partidas,
              montarPartida(s.noite, quantas, a, b, presencas, duracaoSeg),
            ],
          }
        }),

      iniciarCronometro: (partidaId) =>
        set((s) => ({
          partidas: mapPartida(s.partidas, partidaId, (p) =>
            p.iniciadoEmMs !== null || p.status === 'encerrada'
              ? p
              : { ...p, iniciadoEmMs: Date.now(), status: 'em_andamento' },
          ),
        })),

      pausarCronometro: (partidaId) =>
        set((s) => ({
          partidas: mapPartida(s.partidas, partidaId, (p) =>
            p.iniciadoEmMs === null
              ? p
              : {
                  ...p,
                  tempoAcumuladoMs: tempoDecorridoMs(p, Date.now()),
                  iniciadoEmMs: null,
                },
          ),
        })),

      zerarCronometro: (partidaId) =>
        set((s) => ({
          partidas: mapPartida(s.partidas, partidaId, (p) => ({
            ...p,
            tempoAcumuladoMs: 0,
            iniciadoEmMs: null,
            acrescimoSeg: 0,
          })),
        })),

      adicionarAcrescimo: (partidaId, seg) =>
        set((s) => ({
          partidas: mapPartida(s.partidas, partidaId, (p) => ({
            ...p,
            acrescimoSeg: p.acrescimoSeg + seg,
          })),
        })),

      definirDuracao: (partidaId, seg) =>
        set((s) => ({
          partidas: mapPartida(s.partidas, partidaId, (p) => ({
            ...p,
            duracaoSeg: seg,
          })),
        })),

      definirGoleiro: (partidaId, lado, jogadorId) =>
        set((s) => ({
          partidas: mapPartida(s.partidas, partidaId, (p) =>
            lado === 'A'
              ? { ...p, goleiroAId: jogadorId }
              : { ...p, goleiroBId: jogadorId },
          ),
        })),

      registrarGol: (partidaId, jogadorId, timeId) =>
        set((s) => {
          const p = s.partidas.find((x) => x.id === partidaId)
          if (!p || p.status === 'encerrada') return s

          const noTimeA = timeId === p.timeAId
          const noTimeB = timeId === p.timeBId
          if (!noTimeA && !noTimeB) return s

          const gol: Gol = {
            id: novoId(),
            partidaId,
            jogadorId,
            timeId,
            minuto: Math.floor(tempoDecorridoMs(p, Date.now()) / 60000),
            desfeito: false,
          }

          return {
            gols: [...s.gols, gol],
            partidas: mapPartida(s.partidas, partidaId, (x) => ({
              ...x,
              status: 'em_andamento',
              golsA: x.golsA + (noTimeA ? 1 : 0),
              golsB: x.golsB + (noTimeB ? 1 : 0),
            })),
          }
        }),

      desfazerUltimoGol: (partidaId) =>
        set((s) => {
          const ultimo = [...s.gols]
            .reverse()
            .find((g) => g.partidaId === partidaId && !g.desfeito)
          if (!ultimo) return s

          return {
            gols: s.gols.map((g) =>
              g.id === ultimo.id ? { ...g, desfeito: true } : g,
            ),
            partidas: mapPartida(s.partidas, partidaId, (p) => ({
              ...p,
              golsA: p.golsA - (ultimo.timeId === p.timeAId ? 1 : 0),
              golsB: p.golsB - (ultimo.timeId === p.timeBId ? 1 : 0),
            })),
          }
        }),

      // Encerra o jogo e já define o próximo (rodízio):
      // quem ganha fica, quem perde vai para o fim da fila.
      // Em caso de empate, "quemSai" diz qual time deixa o campo.
      encerrarPartida: (partidaId, quemSai) =>
        set((s) => {
          const p = s.partidas.find((x) => x.id === partidaId)
          if (!p || p.status === 'encerrada') return s

          const partidas = mapPartida(s.partidas, partidaId, (x) => ({
            ...x,
            tempoAcumuladoMs: tempoDecorridoMs(x, Date.now()),
            iniciadoEmMs: null,
            status: 'encerrada',
          }))

          const timesExistem =
            s.times.some((t) => t.id === p.timeAId) &&
            s.times.some((t) => t.id === p.timeBId)
          if (!timesExistem || !s.campo) return { partidas }

          let vencedorId = p.timeAId
          let perdedorId = p.timeBId
          if (p.golsB > p.golsA || (p.golsA === p.golsB && quemSai === 'A')) {
            vencedorId = p.timeBId
            perdedorId = p.timeAId
          }

          const proximo = aposPartida(s.fila, vencedorId, perdedorId)
          return { partidas, campo: proximo.campo, fila: proximo.fila }
        }),

      cancelarPartida: (partidaId) =>
        set((s) => ({
          partidas: s.partidas.filter((p) => p.id !== partidaId),
          gols: s.gols.filter((g) => g.partidaId !== partidaId),
        })),
    }),
    {
      name: 'society-da-segunda-v1',
      version: 2,
      // Versão 2: nomes em MAIÚSCULAS, times "Time 1..5", partidas e gols.
      migrate: (persistido, versao) => {
        const estado = persistido as Estado
        if (versao < 2) {
          return {
            ...estado,
            jogadores: (estado.jogadores ?? []).map((j) => ({
              ...j,
              nome: j.nome.toLocaleUpperCase('pt-BR'),
            })),
            times: (estado.times ?? []).map((t) => ({
              ...t,
              nome: `Time ${t.ordem}`,
            })),
            partidas: estado.partidas ?? [],
            gols: estado.gols ?? [],
          }
        }
        return estado
      },
    },
  ),
)