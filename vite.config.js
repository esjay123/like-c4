import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  publicDir: '.snapshots',
  build: {
    target: 'es2022',
    rolldownOptions: {
      onLog(level, log, handler) {
        // This is a client-only viewer. Mantine's server-component directives are redundant.
        if (log.code !== 'MODULE_LEVEL_DIRECTIVE') handler(level, log)
      },
    },
  },
})
