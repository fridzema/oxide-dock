import tsParser from '@typescript-eslint/parser'
import biomeConfig from 'eslint-config-biome'
import pluginVue from 'eslint-plugin-vue'

export default [
  ...pluginVue.configs['flat/recommended'],
  biomeConfig,
  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: {
        parser: tsParser,
      },
    },
    rules: {
      // False positive: ESLint cannot see template usage of script setup bindings
      'no-useless-assignment': 'off',
    },
  },
  {
    // Components copied in by shadcn-vue (make add-shadcn) keep upstream's single-word names
    // and optional props. Like the coverage gate, lint leaves their conventions alone.
    files: ['src/components/ui/**/*.vue'],
    rules: {
      'vue/multi-word-component-names': 'off',
      'vue/require-default-prop': 'off',
    },
  },
  {
    ignores: [
      'dist/',
      'src-tauri/target/',
      'node_modules/',
      'coverage/',
      'src/shared/bindings/',
      'website/.vitepress/cache/',
      'website/.vitepress/dist/',
    ],
  },
]
