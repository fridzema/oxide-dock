<script setup lang="ts">
import { ref } from 'vue'
import { commands, formatError } from '../shared/ipc'

const name = ref('')
const status = ref<{ message: string; error: boolean } | null>(null)

// Round trip through the Rust `greet_checked` command. An empty name comes back
// as a structured AppError, which formatError turns into its message.
async function greet() {
  try {
    status.value = { message: await commands.greetChecked({ name: name.value }), error: false }
  } catch (e) {
    status.value = { message: formatError(e), error: true }
  }
}
</script>

<template>
  <div
    class="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900"
  >
    <div class="flex items-center gap-2">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        stroke-width="1.5"
        stroke="currentColor"
        class="size-5 text-blue-500"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5"
        />
      </svg>
      <h3 class="font-semibold text-gray-900 dark:text-gray-100">Rust Bridge</h3>
    </div>
    <p class="text-sm text-gray-500 dark:text-gray-400">Call a typed Rust command</p>
    <form class="flex gap-2" @submit.prevent="greet">
      <label for="greet-name" class="sr-only">Your name</label>
      <input
        id="greet-name"
        v-model="name"
        data-testid="greet-input"
        type="text"
        placeholder="Your name"
        class="min-w-0 flex-1 rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
      />
      <button
        type="submit"
        data-testid="greet-button"
        class="rounded-lg bg-blue-500 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-blue-600 active:scale-95 dark:bg-blue-600 dark:hover:bg-blue-500"
      >
        Greet
      </button>
    </form>
    <p
      v-if="status"
      role="status"
      data-testid="greet-result"
      class="text-xs"
      :class="status.error ? 'text-red-500' : 'text-green-500 dark:text-green-400'"
    >
      {{ status.message }}
    </p>
  </div>
</template>
