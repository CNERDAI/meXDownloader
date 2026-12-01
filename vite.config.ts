import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const __dirname = dirname(fileURLToPath(import.meta.url))
const pkg = JSON.parse(readFileSync(join(__dirname, 'package.json'), 'utf8')) as { version: string }

/** Puts version in index.html so the UI can read it before any hashed JS loads (avoids stale cached bundles). */
function htmlBuildVersionMeta(): Plugin {
  const tag = `    <meta name="build-version" content="${pkg.version}" />`
  return {
    name: 'html-build-version',
    transformIndexHtml: {
      // Must run after Vite/Rollup rewrite the HTML (script tags move to head, etc.) or the meta is dropped.
      order: 'post',
      handler(html) {
        if (html.includes('name="build-version"')) return html
        return html.replace(/<head(\s[^>]*)?>/i, `<head$1>\n    ${tag}\n`)
      },
    },
  }
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [react(), tailwindcss(), htmlBuildVersionMeta()],
  server: {
    host: '127.0.0.1',
    port: 3030,
    strictPort: true,
    allowedHosts: ['mexdownloader.cnerd.ai', 'meXDownloader.cnerd.ai'],
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3031',
        changeOrigin: true,
        timeout: 0,
        proxyTimeout: 0,
      },
    },
  },
})
