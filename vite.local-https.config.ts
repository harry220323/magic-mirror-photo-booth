import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const localHttpsDirectory = resolve(process.cwd(), '.local-https')
const pfxPath = resolve(localHttpsDirectory, 'server.pfx')
const passphrasePath = resolve(localHttpsDirectory, 'pfx-password.txt')

if (!existsSync(pfxPath) || !existsSync(passphrasePath)) {
  throw new Error('HTTPS 인증서가 없습니다. scripts/setup-local-https.ps1을 먼저 실행해 주세요.')
}

const passphrase = readFileSync(passphrasePath, 'utf8').trim()

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5175,
    strictPort: true,
    https: {
      pfx: readFileSync(pfxPath),
      passphrase,
    },
  },
})
