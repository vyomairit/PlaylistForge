import axios from 'axios'
import { getToken } from './token'

const BASE = import.meta.env.VITE_API_BASE_URL ?? ''

export function createClient(path: string) {
  const client = axios.create({ baseURL: `${BASE}${path}` })
  client.interceptors.request.use((config) => {
    const token = getToken()
    if (token) config.headers.Authorization = `Bearer ${token}`
    return config
  })
  return client
}
