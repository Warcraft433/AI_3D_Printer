import axios from 'axios'
import { getBaseUrl, hostedCpu } from './api'

let pending

export function waitForBackend() {
    if (!hostedCpu) return Promise.resolve()
    if (!pending) {
        pending = pollHealth().finally(() => { pending = undefined })
    }
    return pending
}

async function pollHealth() {
    const deadline = Date.now() + 5 * 60_000
    do {
        try {
            const { data } = await axios.get(getBaseUrl() + '/health', { timeout: 12_000 })
            if (data?.status === 'UP') return
        } catch {
            // Render can return a proxy error or time out while starting.
        }
        await new Promise(resolve => window.setTimeout(resolve, 3000))
    } while (Date.now() < deadline)
    throw new Error('PrintGuard is taking longer than expected to start. Please try again.')
}
