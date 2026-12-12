import { defineConfig } from 'vite'

export default defineConfig({
  base:'./',
  server:{watch:{ignored:['**/.cache/**','**/build/**']}},
  build:{
    target:'es2022',
    modulePreload:false,
    assetsInlineLimit: 4096,
    cssCodeSplit:false,
    // Game textures, engine and physics WASM stay together. The menu loads art on demand.
    chunkSizeWarningLimit: 13000
  }
})
