import { createServer } from 'node:http'
import { lookup } from 'node:dns/promises'
import { hostname } from 'node:os'
import { AsyncLocalStorage } from 'node:async_hooks'
import { trace as otelTrace } from '@opentelemetry/api'
import { log } from './observability/log.js'
const trace = new AsyncLocalStorage()
const cursor = new Map()
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

export const services = ['web', 'order', 'query', 'dispatch', 'pricing']
export const port = name => Number(process.env[name.toUpperCase() + '_PORT'] || 8300 + services.indexOf(name))
export const base = name => process.env[name.toUpperCase() + '_URL'] || 'http://127.0.0.1:' + port(name)
export const matchMs = Number(process.env.MATCH_MS || 75000)
export const accounts = {
  p1: '乘客1', p2: '乘客2', p3: '乘客3',
  d1: '司机1', d2: '司机2', d3: '司机3'
}
export { log }

export class Problem extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
export function check(condition, status, message) {
  if (!condition) throw new Problem(status, message)
}
export function role(id, kind) {
  check(Object.hasOwn(accounts, id) && id.startsWith(kind), 403, '当前身份无权执行此操作')
}
export function database(name, dir = process.env.DATA_DIR || './data') {
  mkdirSync(dir, { recursive: true })
  const db = new DatabaseSync(join(dir, name + '.sqlite'))
  db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000; PRAGMA foreign_keys=ON')
  return db
}
// Transactions are synchronous. Never hold a SQLite lock across RPCs.
export function atomic(db, fn) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    if (result instanceof Promise) throw new TypeError('async transaction')
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export async function rpc(name, path, body, actor, method = body ? 'POST' : 'GET', timeout = Number(process.env.RPC_MS || 1500)) {
  try {
    const url = new URL(base(name) + path)
    if (url.hostname === name) {
      const ips = (await lookup(name, { all:true, family:4 })).map(x=>x.address).sort()
      const index = cursor.get(name) || 0
      url.hostname = ips[index % ips.length]
      cursor.set(name, index + 1)
    }
    const response = await fetch(url, {
      method, signal: AbortSignal.timeout(timeout),
      headers: { 'content-type': 'application/json', 'x-actor': actor || '', 'x-trace': trace.getStore() || crypto.randomUUID() },
      body: method === 'GET' ? undefined : JSON.stringify(body)
    })
    const data = await response.json()
    log('rpc', { trace:trace.getStore(), name, method, url:url.href, instance:response.headers.get('x-instance'), status:response.status })
    check(response.ok, response.status, data.error)
    return data
  } catch (e) {
    if (e instanceof Problem) throw e
    const problem = new Problem(503, name + ' 服务暂不可用，请稍后重试')
    problem.reason = e.name === 'TimeoutError' ? 'timeout' : 'unavailable'
    log('rpc.failed', { name, method, status: problem.status, reason: problem.reason, trace: trace.getStore() }, 'warn')
    throw problem
  }
}

export function serve(name, route, tick, observe) {
  const server = createServer(async (req, res) => {
    const id = name === 'web' ? crypto.randomUUID() : req.headers['x-trace'] || crypto.randomUUID()
    trace.enterWith(id)
    res.setHeader('x-trace', id)
    res.setHeader('x-instance', hostname())
    const span = otelTrace.getActiveSpan()
    if (name === 'web' && span?.isRecording()) res.setHeader('x-otel-trace-id', span.spanContext().traceId)
    let record
    const send = (code, data) => {
      record?.(code, data)
      if (req.url !== '/health') log('response', { trace:id, name, path:req.url, code, order:data?.id })
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(data))
    }
    try {
      const path = new URL(req.url, 'http://localhost').pathname
      record = observe?.(req, res, path)
      if (path === '/health') return send(200, { service: name, pid: process.pid, ok: true })
      let raw = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        raw += chunk
        check(raw.length < 32768, 413, '请求过大')
      }
      let body
      try { body = JSON.parse(raw || '{}') } catch { throw new Problem(400, '无效 JSON') }
      check(body && typeof body === 'object' && !Array.isArray(body), 400, '需要 JSON 对象')
      const result = await route({ path, method: req.method, actor: req.headers['x-actor'], body, req, res })
      if (res.writableEnded) return
      check(result !== undefined, 404, '接口不存在')
      send(200, result)
    } catch (e) {
      if (!e.status) log('request.failed', { name, error: e.message }, 'error')
      send(e.status || 500, { error: e.status ? e.message : '处理失败，请稍后重试' })
    }
  })
  server.listen(port(name), process.env.BIND || '127.0.0.1', () => log('ready', { name, port: server.address().port, pid: process.pid }))
  if (tick) {
    let running = false
    const timer = setInterval(async () => {
      if (running) return
      running = true
      try { await tick() } catch (error) { console.error(error) }
      finally { running = false }
    }, Number(process.env.TICK_MS || 300))
    server.on('close', () => clearInterval(timer))
  }
  return server
}
