import { createClient } from './client'
import { clearToken } from './token'

const client = createClient('/api/auth')

export async function login() {
  const { data } = await client.get<{ url: string }>('/login')
  window.location.href = data.url
}

export async function getMe() {
  const { data } = await client.get('/me')
  return data
}

export async function logout() {
  try {
    await client.post('/logout')
  } finally {
    clearToken()
  }
}
