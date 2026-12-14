import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { HORA_CORTE_PADRAO, JOGADORES_POR_TIME } from '../tipos'
import type {
  Gol,
  Jogador,
  MotivoSaida,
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
  contarTimesCompletos,
  montarEntradaPlano,
  planejarCompletar,
} from '../regras/rodizio'
import { TIMES_PADRAO } from '../regras/times'
import { dataBrasilia, isoDeBrasilia } from '../util/tempo'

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
    motivoSaida: null,
    substituidoPorId: null,
  }
}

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
  campo: [string, string] | null
  fila: string[]
  partidas: Partida[]
  gols: Gol[]
  horaSimulada: string | null

  adicionarJogador: (nome: string, tipo: TipoJogador) => void
  colocarNaNoite: (jogadorId: string) => void
  marcarChegou: (jogadorId: string) => void
  desfazerChegada: (jogadorId: string) => void
  marcarNaoVai: (jogadorId: string) => void
  retirarComMotivo: (jogadorId: string, motivo: MotivoSaida) => string | null
  voltarParaConfirmado: (jogadorId: string) => void
  removerDaNoite: (jogadorId: string) => void
  novaNoite: () => void
  definirHoraSimulada: (hora: string | null) => void

  aplicarSorteio: (grupos: string[][]) => void
  desfazerTimes: () => void
  moverParaTime: (jogadorId: string, timeId: string | null) => void
  trocarJogadores: (idA: string, idB: string) => void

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
  encerrarPartida: (
    partidaId: string,
    opcoes?: { quemSai?: 'A' | 'B'; vencedorPenaltisId?: 'A' | 'B' },
  ) => void
  cancelarPartida: (partidaId: string) => void
}

export const useSociety = create<Estado>()(
  persist(
    (set, get) => ({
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
                    motivoSaida: null,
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

      // Retira o jogador com motivo (contusão / desistência / outro),
      // sobe o próximo disponível e, se o time ficar com vaga, puxa do próximo time na ordem.
      retirarComMotivo: (jogadorId, motivo) => {
        let substitutoNome: string | null = null

        set((s) => {
          const alvo = s.presencas.find((p) => p.jogadorId === jogadorId)
          if (!alvo) return s

          const timeDoAlvo = alvo.timeId
          const maiorOrdem = s.presencas.reduce(
            (maior, p) => Math.max(maior, p.ordemChegada ?? 0),
            0,
          )
          const chegouEm = momentoDaChegada(s.noite, s.horaSimulada)

          // Procura primeiro alguém de fora que já tenha chegado sem time,
          // ou alguém confirmado caso ainda não tenha chegado.
          const candidatoFora =
            s.presencas.find(
              (p) =>
                p.jogadorId !== jogadorId &&
                p.status === 'chegou' &&
                p.timeId === null,
            ) ??
            s.presencas.find(
              (p) => p.jogadorId !== jogadorId && p.status === 'confirmado',
            )

          let substitutoId: string | null = null
          if (candidatoFora) {
            substitutoId = candidatoFora.jogadorId
            substitutoNome =
              s.jogadores.find((j) => j.id === substitutoId)?.nome ?? null
          }

          let presencasAtualizadas = s.presencas.map((p) => {
            if (p.jogadorId === jogadorId) {
              return {
                ...p,
                status: 'nao_vai' as const,
                timeId: null,
                ordemChegada: null,
                motivoSaida: motivo,
                substituidoPorId: substitutoId,
              }
            }
            if (substitutoId && p.jogadorId === substitutoId) {
              return {
                ...p,
                status: 'chegou' as const,
                chegouEm: p.chegouEm ?? chegouEm,
                ordemChegada: p.ordemChegada ?? maiorOrdem + 1,
                timeId: timeDoAlvo,
                motivoSaida: null,
              }
            }
            return p
          })

          // Se o time do jogador que saiu ficou com menos de 5 e não havia reserva fora,
          // puxa o primeiro jogador do próximo time na fila.
          if (timeDoAlvo && !substitutoId) {
            const qtdNoTime = presencasAtualizadas.filter(
              (p) => p.status === 'chegou' && p.timeId === timeDoAlvo,
            ).length
            if (qtdNoTime < JOGADORES_POR_TIME) {
              const ordemTimes = [
                ...(s.campo ?? []),
                ...s.fila,
              ].filter((id) => id !== timeDoAlvo)

              for (const proxTimeId of ordemTimes) {
                const doador = presencasAtualizadas.find(
                  (p) => p.status === 'chegou' && p.timeId === proxTimeId,
                )
                if (doador) {
                  substitutoId = doador.jogadorId
                  substitutoNome =
                    s.jogadores.find((j) => j.id === substitutoId)?.nome ??
                    null
                  presencasAtualizadas = presencasAtualizadas.map((p) =>
                    p.jogadorId === doador.jogadorId
                      ? { ...p, timeId: timeDoAlvo }
                      : p,
                  )
                  break
                }
              }
            }
          }

          // Se houver partida em andamento com esse time, atualiza o elenco da partida.
          const partidasAtualizadas = s.partidas.map((part) => {
            if (part.noiteId !== s.noite.id || part.status === 'encerrada') {
              return part
            }
            const atualizaLista = (ids: string[]) => {
              if (!ids.includes(jogadorId)) return ids
              const semSair = ids.filter((id) => id !== jogadorId)
              if (substitutoId && !semSair.includes(substitutoId)) {
                return [...semSair, substitutoId]
              }
              return semSair
            }
            return {
              ...part,
              jogadoresAIds: atualizaLista(part.jogadoresAIds),
              jogadoresBIds: atualizaLista(part.jogadoresBIds),
            }
          })

          return {
            presencas: presencasAtualizadas,
            partidas: partidasAtualizadas,
          }
        })

        return substitutoNome ?? get().jogadores.find((j) => j.id === jogadorId)?.nome ?? null
      },

      voltarParaConfirmado: (jogadorId) =>
        set((s) => ({
          presencas: s.presencas.map((p) =>
            p.jogadorId === jogadorId
              ? { ...p, status: 'confirmado', motivoSaida: null }
              : p,
          ),
        })),

      removerDaNoite: (jogadorId) =>
        set((s) => ({
          presencas: s.presencas.filter((p) => p.jogadorId !== jogadorId),
        })),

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

      iniciarRodizio: () =>
        set((s) => {
          if (s.times.length < 2) return s
          return {
            campo: [s.times[0].id, s.times[1].id] as [string, string],
            fila: s.times.slice(2).map((t) => t.id),
          }
        }),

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

      encerrarPartida: (partidaId, opcoes) =>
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

          const completos = contarTimesCompletos(s.times, s.presencas)
          const proximo = aposPartida({
            times: s.times,
            campo: s.campo,
            fila: s.fila,
            golsA: p.golsA,
            golsB: p.golsB,
            timeAId: p.timeAId,
            timeBId: p.timeBId,
            totalTimesCompletos: completos,
            vencedorPenaltisId: opcoes?.vencedorPenaltisId,
            quemSai: opcoes?.quemSai,
          })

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