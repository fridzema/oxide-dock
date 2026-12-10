import { error as logError } from '@tauri-apps/plugin-log'
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './style.css'

// oxide:frontend-imports

const app = createApp(App)

app.use(createPinia())
app.use(router)

app.config.errorHandler = (err, _instance, info) => {
  const msg = err instanceof Error ? err.message : String(err)
  console.error(`Unhandled Vue error (${info}):`, err)
  logError(`Unhandled Vue error (${info}): ${msg}`).catch(() => {})
}

window.addEventListener('unhandledrejection', (event) => {
  const msg = event.reason instanceof Error ? event.reason.message : String(event.reason)
  console.error('Unhandled promise rejection:', event.reason)
  logError(`Unhandled promise rejection: ${msg}`).catch(() => {})
})

// oxide:frontend-init

app.mount('#app')
