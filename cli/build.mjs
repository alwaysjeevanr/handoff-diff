import { build } from 'vite'
import { chmod } from 'node:fs/promises'

// Ship the shared TypeScript engine with the command, without runtime npm dependencies.
await build({
  configFile: false,
  build: {
    ssr: 'cli/index.mjs',
    outDir: 'dist-cli',
    rollupOptions: {
      output: { entryFileNames: 'handoffdiff.mjs', banner: '#!/usr/bin/env node' },
    },
  },
})
await chmod('dist-cli/handoffdiff.mjs', 0o755)
