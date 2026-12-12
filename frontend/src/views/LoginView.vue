<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { errorMessage } from '@/api/client'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const email = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)

async function submit() {
  loading.value = true
  error.value = ''
  try {
    await auth.login(email.value, password.value)
    router.push((route.query.next as string) || '/')
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-wrap">
    <form class="card login" @submit.prevent="submit">
      <h1>🍄 Mushroom Chamber</h1>
      <p class="muted">Sign in to monitor your chambers.</p>
      <label>Email <input v-model="email" type="email" required autocomplete="username" /></label>
      <label>Password <input v-model="password" type="password" required autocomplete="current-password" /></label>
      <p v-if="error" class="text-bad small">{{ error }}</p>
      <button class="btn primary block" :disabled="loading">{{ loading ? 'Signing in…' : 'Sign in' }}</button>
    </form>
  </div>
</template>
