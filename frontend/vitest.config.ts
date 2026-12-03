import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

// A dátumtesztek (pl. nyári időszámítás váltása) a felhasználók időzónájában futnak,
// bármilyen gépen vagy CI-ben. A tesztfolyamatok ezt a környezeti változót öröklik.
process.env.TZ = 'Europe/Budapest'

// A vite.config.ts beállításaira épül (pluginok, @ alias, React dedupe).
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      // Minden teszt tiszta lappal indul (vi.fn, vi.spyOn, időzítők).
      restoreMocks: true,
      coverage: {
        provider: 'v8',
        reportsDirectory: './coverage',
        // text: konzol, html: böngészős riport, json-summary / json: gépi feldolgozás (pl. CI összesítő).
        reporter: ['text', 'html', 'json-summary', 'json'],
        // Bukó teszt esetén is készüljön riport (a CI így akkor is feltölti).
        reportOnFailure: true,
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/vite-env.d.ts', 'src/types/**'],
      },
    },
  }),
)
