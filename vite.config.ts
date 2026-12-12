import { defineConfig } from 'vite'

export default defineConfig({
  base:'./',
  server:{watch:{ignored:['**/.cache/**','**/build/**']}},
  build:{
    target:'es2022',
    modulePreload:false,
    assetsInlineLimit: 4 * 1024 * 1024,
    cssCodeSplit:false,
    // The engine, its WASM module and texture atlases travel together offline.
    chunkSizeWarningLimit: 13000
  }
})
