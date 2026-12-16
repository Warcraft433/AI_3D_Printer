import { useEffect, useState } from 'react'
import { waitForBackend } from '../services/backendReadiness'

export default function BackendStartup() {
    const [status, setStatus] = useState('')

    useEffect(() => {
        let active = true
        const notice = window.setTimeout(() => setStatus('PrintGuard is starting. The first visit after inactivity can take a few minutes.'), 1500)

        waitForBackend()
            .catch(() => {}) // The session or form handles a failed readiness check.
            .finally(() => {
                window.clearTimeout(notice)
                if (active) setStatus('')
            })
        return () => {
            active = false
            window.clearTimeout(notice)
        }
    }, [])

    return status ? <p role="status" className="fixed bottom-4 left-4 right-4 z-[100] mx-auto max-w-lg rounded-lg border border-amber-500/50 bg-slate-950 p-4 text-sm text-amber-100">{status}</p> : null
}
