interface TelaEmConstrucaoProps {
  titulo: string
  descricao: string
}

export default function TelaEmConstrucao({
  titulo,
  descricao,
}: TelaEmConstrucaoProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-slate-700 p-8 text-center">
      <h2 className="text-2xl font-extrabold text-lime-400">{titulo}</h2>
      <p className="text-slate-400">{descricao}</p>
      <span className="rounded-full bg-slate-800 px-4 py-1 text-sm text-slate-300">
        Em construção
      </span>
    </div>
  )
}