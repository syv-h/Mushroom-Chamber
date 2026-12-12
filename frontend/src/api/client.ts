import axios from 'axios'

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  headers: { Accept: 'application/json' },
})

/** AdonisJS transformers wrap payloads in { data }. */
export function unwrap<T>(body: { data: T }): T {
  return body.data
}

/** Pull a readable message out of an Adonis/Vine error response. */
export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as any
    return data?.errors?.[0]?.message ?? data?.error ?? data?.message ?? error.message
  }
  return String(error)
}
