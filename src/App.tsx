import { useState } from 'react'
import Abas from './componentes/Abas'
import Artilharia from './telas/Artilharia'
import Partida from './telas/Partida'
import Presenca from './telas/Presenca'
import Rodizio from './telas/Rodizio'
import Times from './telas/Times'
import type { AbaId } from './tipos'

export default function App() {
  const [aba, setAba] = useState<AbaId>('presenca')

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/95 px-4 py-4 backdrop-blur">
        <h1 className="text-xl font-extrabold tracking-tight">
          ⚽ Society da <span className="text-lime-400">Segunda</span>
        </h1>
        <p className="text-sm text-slate-400">19:00 às 21:00</p>
      </header>

      <main className="flex-1 px-4 pt-4 pb-28">
        {aba === 'presenca' && <Presenca />}
        {aba === 'times' && <Times />}
        {aba === 'chaveamento' && <Rodizio />}
        {aba === 'partida' && <Partida />}
        {aba === 'artilharia' && <Artilharia />}
      </main>

      <Abas ativa={aba} aoMudar={setAba} />
    </div>
  )
}