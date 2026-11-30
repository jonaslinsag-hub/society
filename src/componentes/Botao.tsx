import type { ButtonHTMLAttributes } from 'react'

type Variante = 'primario' | 'secundario' | 'perigo'

interface BotaoProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante
}

const estilos: Record<Variante, string> = {
  primario: 'bg-lime-400 text-slate-950 active:bg-lime-300',
  secundario: 'bg-slate-800 text-slate-50 active:bg-slate-700',
  perigo: 'bg-red-500 text-white active:bg-red-400',
}

export default function Botao({
  variante = 'primario',
  className = '',
  ...props
}: BotaoProps) {
  return (
    <button
      {...props}
      className={`min-h-14 rounded-2xl px-6 text-lg font-bold transition-colors disabled:opacity-40 ${estilos[variante]} ${className}`}
    />
  )
}