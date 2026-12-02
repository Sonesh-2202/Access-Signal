import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const BACKEND_DIR = path.join(ROOT, 'backend')
const FRONTEND_DIR = path.join(ROOT, 'frontend')

const proxyUrl = new URL(process.env.VITE_API_PROXY ?? 'http://127.0.0.1:8000')
const rawHost = proxyUrl.hostname || '127.0.0.1'
const apiHost = rawHost === 'localhost' ? '127.0.0.1' : rawHost
const apiPort = Number(proxyUrl.port) || 8000
const isWin = process.platform === 'win32'

function isPortOpen(host, port) {
  return new Promise((resolve) => {
    const sock = net.createConnection({ host, port })
    sock.setTimeout(500)
    sock.on('connect', () => {
      sock.destroy()
      resolve(true)
    })
    sock.on('timeout', () => {
      sock.destroy()
      resolve(false)
    })
    sock.on('error', () => resolve(false))
  })
}

async function waitForPort(host, port, timeoutMs = 15000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (await isPortOpen(host, port)) return true
    await new Promise((r) => setTimeout(r, 250))
  }
  return false
}

function findPython() {
  const venvWin = path.join(BACKEND_DIR, '.venv', 'Scripts', 'python.exe')
  const venvUnix = path.join(BACKEND_DIR, '.venv', 'bin', 'python')
  if (existsSync(venvWin)) return venvWin
  if (existsSync(venvUnix)) return venvUnix
  return isWin ? 'python' : 'python3'
}

function prefixStream(stream, tag, target) {
  let buf = ''
  stream.on('data', (chunk) => {
    buf += chunk.toString()
    const lines = buf.split(/\r?\n/)
    buf = lines.pop() ?? ''
    for (const line of lines) {
      if (line.length > 0) target.write(`${tag} ${line}\n`)
    }
  })
  stream.on('end', () => {
    if (buf.length > 0) target.write(`${tag} ${buf}\n`)
  })
}

function killTree(child) {
  if (!child || child.exitCode !== null || child.killed) return
  if (isWin && child.pid) {
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    child.kill('SIGTERM')
  }
}

async function main() {
  const extraViteArgs = process.argv.slice(2)
  const children = []
  let exiting = false

  const shutdown = (code = 0) => {
    if (exiting) return
    exiting = true
    for (const c of children) killTree(c)
    process.exit(code)
  }

  process.on('SIGINT', () => shutdown(0))
  process.on('SIGTERM', () => shutdown(0))

  const skipBackend = Boolean(process.env.VITE_API_BASE) || (await isPortOpen(apiHost, apiPort))

  if (skipBackend) {
    console.log(
      process.env.VITE_API_BASE
        ? `[dev] Using VITE_API_BASE=${process.env.VITE_API_BASE}`
        : `[dev] Backend already listening on ${apiHost}:${apiPort}`,
    )
  } else {
    const py = findPython()
    console.log('[dev] Resetting and seeding demo database...')
    const seed = spawnSync(py, ['-m', 'scripts.seed_demo', '--reset'], {
      cwd: BACKEND_DIR,
      stdio: 'inherit',
      env: process.env,
    })
    if (seed.status !== 0) {
      console.warn(`[dev] seed_demo exited with code ${seed.status ?? 1}; continuing anyway.`)
    }
    console.log(`[dev] Starting FastAPI backend on http://${apiHost}:${apiPort} (${py})`)
    const api = spawn(py, ['-m', 'uvicorn', 'app.main:app', '--host', apiHost, '--port', String(apiPort), '--reload'], {
      cwd: BACKEND_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env,
    })
    children.push(api)
    prefixStream(api.stdout, '[api]', process.stdout)
    prefixStream(api.stderr, '[api]', process.stderr)
    api.on('exit', (code) => {
      if (!exiting) {
        console.error(`[api] exited with code ${code ?? 1}`)
        shutdown(code ?? 1)
      }
    })

    const ready = await waitForPort(apiHost, apiPort, 15000)
    if (!ready) {
      console.warn(`[dev] Backend did not open port ${apiPort} within 15s; starting Vite anyway.`)
    }
  }

  const viteBin = path.join(FRONTEND_DIR, 'node_modules', 'vite', 'bin', 'vite.js')
  console.log('[dev] Starting Vite frontend dev server...')
  const web = spawn(process.execPath, [viteBin, ...extraViteArgs], {
    cwd: FRONTEND_DIR,
    stdio: ['inherit', 'pipe', 'pipe'],
    env: {
      ...process.env,
      VITE_API_PROXY: process.env.VITE_API_PROXY ?? `http://${apiHost}:${apiPort}`,
    },
  })
  children.push(web)
  prefixStream(web.stdout, '[web]', process.stdout)
  prefixStream(web.stderr, '[web]', process.stderr)
  web.on('exit', (code) => {
    if (!exiting) shutdown(code ?? 0)
  })
}

main().catch((err) => {
  console.error('[dev] Failed to start:', err)
  process.exit(1)
})
