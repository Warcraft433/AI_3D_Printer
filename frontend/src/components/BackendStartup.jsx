import { useEffect, useState } from 'react'
import api from '../services/api'

export default function BackendStartup() {
    const [status, setStatus] = useState('')

    useEffect(() => {
        const abort = new AbortController()
        let nextAttempt
        const notice = window.setTimeout(() => setStatus('PrintGuard is starting. This can take a minute after inactivity.'), 1500)

        async function check(remaining) {
            try {
                const response = await api.get('/health', { timeout: 8000, signal: abort.signal })
                if (response.data?.status !== 'UP') throw new Error('Backend starting')
                window.clearTimeout(notice)
                setStatus('')
            } catch {
                if (abort.signal.aborted) return
                if (remaining > 1) nextAttempt = window.setTimeout(() => check(remaining - 1), 3000)
                else setStatus('PrintGuard is taking longer to start. Reload the page to try again.')
            }
        }

        check(10)
        return () => {
            abort.abort()
            window.clearTimeout(notice)
            window.clearTimeout(nextAttempt)
        }
    }, [])

    return status ? <p role="status" className="fixed bottom-4 left-4 right-4 z-[100] mx-auto max-w-lg rounded-lg border border-amber-500/50 bg-slate-950 p-4 text-sm text-amber-100">{status}</p> : null
}
