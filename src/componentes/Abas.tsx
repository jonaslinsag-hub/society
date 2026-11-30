import type { AbaId } from '../tipos'

interface AbasProps {
  ativa: AbaId
  aoMudar: (aba: AbaId) => void
}

const abas: { id: AbaId; icone: string; rotulo: string }[] = [
  { id: 'presenca', icone: '✅', rotulo: 'Presença' },
  { id: 'times', icone: '👕', rotulo: 'Times' },
  { id: 'chaveamento', icone: '🔄', rotulo: 'Rodízio' },
  { id: 'partida', icone: '⏱️', rotulo: 'Partida' },
  { id: 'artilharia', icone: '⚽', rotulo: 'Artilharia' },
]

export default function Abas({ ativa, aoMudar }: AbasProps) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-800 bg-slate-900"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {abas.map((aba) => {
        const selecionada = aba.id === ativa
        return (
          <button
            key={aba.id}
            onClick={() => aoMudar(aba.id)}
            className={`flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors ${
              selecionada ? 'text-lime-400' : 'text-slate-400'
            }`}
          >
            <span className="text-2xl leading-none">{aba.icone}</span>
            {aba.rotulo}
          </button>
        )
      })}
    </nav>
  )
}