import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

// The browser calls `/api/*`; Vite forwards it to the Blood backend.
// `BLOG_API_URL` overrides the origin.
const proxy = {
  '/api': {
    target: process.env.BLOG_API_URL ?? 'http://localhost:8080',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api/, ''),
  },
}

export default defineConfig({
  resolve: { tsconfigPaths: true },
  server: { port: 3000, proxy },
  preview: { port: 3000, proxy },
  plugins: [tailwindcss()],
  test: { environment: 'happy-dom' },
})
