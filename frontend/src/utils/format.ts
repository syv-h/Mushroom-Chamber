export function fmt(value: number | null | undefined, digits = 1): string {
  return value === null || value === undefined ? '—' : value.toFixed(digits)
}

export function timeAgo(iso: string | null): string {
  if (!iso) return 'never'
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 5) return 'just now'
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return new Date(iso).toLocaleString()
}

/** Browser clock as "time HH:MM", the firmware's day/night clock command. */
export function clockCommand(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `time ${p(d.getHours())}:${p(d.getMinutes())}`
}
