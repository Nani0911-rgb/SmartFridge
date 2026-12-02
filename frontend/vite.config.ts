import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // A backend CORS-beállítása csak a http://localhost:5173 címet engedi (sütivel együtt),
    // ezért foglalt port esetén ne lépjen át másikra.
    port: 5173,
    strictPort: true,
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
    // Windowson, ha a Vite kisbetűs meghajtójelű munkakönyvtárból indul (c:\... – így adja
    // pl. a VS Code és a Git Bash), a függőség-optimalizáló egy második React-példányt
    // csomagolt a lucide-react mellé („Invalid hook call”). A dedupe kikényszeríti,
    // hogy mindenki ugyanazt az egy React-et használja.
    dedupe: ['react', 'react-dom'],
  },
})
