import { setTimeout as sleep } from 'node:timers/promises'
import { log } from '../common.js'

export function protectedProfile(call) {
  let failures = 0, until = 0, probing = false, epoch = 0
  return async id => {
    if (probing || Date.now() < until) throw Object.assign(new Error('circuit open'), { reason: 'circuit_open' })
    const generation = epoch
    const probe = Boolean(until)
    if (probe) probing = true
    try {
      for (let attempt = 0; ; attempt++) {
        try {
          const result = await call('dispatch', '/profiles/' + id, undefined, undefined, 'GET', 300)
          if (!['name','plate','car'].every(k => typeof result?.[k] === 'string' && result[k]))
            throw Object.assign(new Error('invalid profile'), { reason: 'invalid_profile' })
          if (generation === epoch) {
            failures = until = 0
            if (probe) log('closed', {})
          }
          return result
        } catch (error) {
          if (error.status < 500) throw error
          if (!attempt && !probe && error.status >= 500) {
            log('retry', { status: error.status, reason: error.reason }, 'warn')
            await sleep(50)
            if (generation !== epoch) throw error
            continue
          }
          if (generation === epoch && (probe || ++failures >= 3)) {
            epoch++
            until = Date.now() + 2000
            log('open', { until, reason: error.reason }, 'warn')
          }
          throw error
        }
      }
    } finally {
      if (probe) probing = false
    }
  }
}
