const FUSO = 'America/Sao_Paulo'

// "HH:MM" no horário de Brasília
export function horaBrasilia(data: Date = new Date()): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: FUSO,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(data)
}

// "AAAA-MM-DD" no horário de Brasília
export function dataBrasilia(data: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(data)
}

export function horaCurtaBrasilia(iso: string | null): string {
  return iso ? horaBrasilia(new Date(iso)) : ''
}

// Converte "AAAA-MM-DD" + "HH:MM" (horário de Brasília) em data ISO
export function isoDeBrasilia(data: string, hora: string): string {
  return new Date(`${data}T${hora}:00-03:00`).toISOString()
}

// "AAAA-MM-DD" -> "DD/MM/AAAA"
export function dataBonita(data: string): string {
  const [ano, mes, dia] = data.split('-')
  return `${dia}/${mes}/${ano}`
}

export function diaDaSemana(data: string): string {
  return new Date(`${data}T12:00:00-03:00`).toLocaleDateString('pt-BR', {
    weekday: 'long',
    timeZone: FUSO,
  })
}