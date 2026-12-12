import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { authApi } from '@/api/chamber'
import { TOKEN_KEY } from '@/api/client'
import type { User } from '@/types'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem(TOKEN_KEY))
  const user = ref<User | null>(null)
  const isLoggedIn = computed(() => !!token.value)

  async function login(email: string, password: string) {
    const res = await authApi.login(email, password)
    token.value = res.token
    user.value = res.user
    localStorage.setItem(TOKEN_KEY, res.token)
  }

  async function loadProfile() {
    if (token.value && !user.value) user.value = await authApi.profile()
  }

  async function logout() {
    try {
      await authApi.logout()
    } finally {
      token.value = null
      user.value = null
      localStorage.removeItem(TOKEN_KEY)
    }
  }

  return { token, user, isLoggedIn, login, loadProfile, logout }
})
