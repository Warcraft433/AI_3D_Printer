import { createContext, useContext, useState, useEffect } from 'react'
import api from '../services/api'
import { waitForBackend } from '../services/backendReadiness'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
    const [user, setUser] = useState(() => {
        const saved = localStorage.getItem('user')
        if (saved) {
            try { return JSON.parse(saved) } catch { return null }
        }
        return null
    })
    const [loading, setLoading] = useState(true)
    const [sessionError, setSessionError] = useState(false)
    const [sessionAttempt, setSessionAttempt] = useState(0)

    // Check existing session on load
    useEffect(() => {
        const token = localStorage.getItem('access') || localStorage.getItem('token')
        if (!token) {
            setUser(null)
            setLoading(false)
            return
        }

        let active = true
        setLoading(true)
        setSessionError(false)
        waitForBackend()
            .then(() => active && api.get('/auth/me/', { timeout: 15_000 }))
            .then(res => {
                if (active && res?.data) {
                    setUser(res.data)
                    localStorage.setItem('user', JSON.stringify(res.data))
                }
            })
            .catch(err => {
                if (!active) return
                if (err.response?.status !== 401) {
                    setSessionError(true)
                    return
                }
                localStorage.removeItem('access')
                localStorage.removeItem('token')
                localStorage.removeItem('user')
                setUser(null)
            })
            .finally(() => { if (active) setLoading(false) })
        return () => { active = false }
    }, [sessionAttempt])

    const login = async (username, password) => {
        await waitForBackend()
        const res = await api.post('/auth/login/', { username, password })
        const token = res.data.access
        const userData = res.data.user || { username }
        localStorage.setItem('access', token)
        localStorage.setItem('token', token)
        localStorage.setItem('user', JSON.stringify(userData))
        setUser(userData)
        return res.data
    }

    const register = async (username, email, password) => {
        await waitForBackend()
        await api.post('/auth/register/', { username, email, password })
        return login(username, password)
    }

    const logout = () => {
        localStorage.removeItem('access')
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        setUser(null)
        window.location.href = '/login'
    }

    return (
        <AuthContext.Provider value={{
            user, loading, sessionError, login, register, logout,
            retrySession: () => setSessionAttempt(attempt => attempt + 1),
        }}>
            {children}
        </AuthContext.Provider>
    )
}

export const useAuth = () => useContext(AuthContext)
