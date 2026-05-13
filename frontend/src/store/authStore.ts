import { create } from 'zustand'
import type { User, TokenResponse } from '@/types'
import { api } from '@/api/client'

interface AuthState {
  user: User | null
  token: string | null
  isLoading: boolean
  login: (username: string, password: string) => Promise<void>
  register: (username: string, displayName: string, password: string) => Promise<void>
  guestJoin: (displayName: string) => Promise<void>
  logout: () => void
  loadUser: () => Promise<void>
  setUser: (user: User) => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('token'),
  isLoading: true,

  login: async (username: string, password: string) => {
    const data = await api.post<TokenResponse>('/auth/login', { username, password })
    localStorage.setItem('token', data.access_token)
    set({ user: data.user, token: data.access_token })
  },

  register: async (username: string, displayName: string, password: string) => {
    const data = await api.post<TokenResponse>('/auth/register', {
      username,
      display_name: displayName,
      password,
    })
    localStorage.setItem('token', data.access_token)
    set({ user: data.user, token: data.access_token })
  },

  guestJoin: async (displayName: string) => {
    const data = await api.post<TokenResponse>('/auth/guest', {
      display_name: displayName,
    })
    localStorage.setItem('token', data.access_token)
    set({ user: data.user, token: data.access_token })
  },

  logout: () => {
    localStorage.removeItem('token')
    set({ user: null, token: null })
  },

  loadUser: async () => {
    const token = localStorage.getItem('token')
    if (!token) {
      set({ isLoading: false })
      return
    }
    try {
      const user = await api.get<User>('/auth/me')
      set({ user, token, isLoading: false })
    } catch {
      localStorage.removeItem('token')
      set({ user: null, token: null, isLoading: false })
    }
  },

  setUser: (user: User) => set({ user }),
}))
