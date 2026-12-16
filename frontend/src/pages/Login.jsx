import AuthLayout from '../components/AuthLayout'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LogIn, Eye, EyeOff, Lock, User, AlertCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function Login() {
    const { login } = useAuth()
    const navigate = useNavigate()
    const [form, setForm] = useState({ username: '', password: '' })
    const [showPassword, setShowPassword] = useState(false)
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)

    const doLogin = async (username, password) => {
        setLoading(true)
        setError('')
        try {
            await login(username, password)
            navigate('/')
        } catch (err) {
            const apiError = err.response?.data?.error || err.response?.data?.detail
            if (apiError) {
                setError(apiError)
            } else if (err.response?.status === 401) {
                setError('Invalid username or password')
            } else if (err.response?.status === 400) {
                setError('Invalid input. Please check your credentials.')
            } else {
                setError('Unable to connect to PrintGuard. Please try again.')
            }
        } finally {
            setLoading(false)
        }
    }

    const submit = (e) => {
        e.preventDefault()
        const trimmedUser = form.username.trim()
        if (!trimmedUser) {
            setError('Please enter your username')
            return
        }
        if (!form.password) {
            setError('Please enter your password')
            return
        }
        doLogin(trimmedUser, form.password)
    }

    return (
        <AuthLayout>
            {error && (
                <div role="alert" className="mb-4 px-4 py-3 rounded-lg bg-danger/10 border border-danger/25 text-danger text-sm flex items-start gap-2">
                    <AlertCircle size={16} className="mt-0.5 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            <form onSubmit={submit} className="space-y-5">
                <div>
                    <label className="label" htmlFor="login-username">Username</label>
                    <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-muted">
                            <User size={16} />
                        </div>
                        <input
                            id="login-username"
                            className="input bg-card pl-10"
                            type="text"
                            placeholder="Enter your username"
                            value={form.username}
                            onChange={e => setForm({ ...form, username: e.target.value })}
                            required
                            autoComplete="username"
                        />
                    </div>
                </div>
                <div>
                    <label className="label" htmlFor="login-password">Password</label>
                    <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-muted">
                            <Lock size={16} />
                        </div>
                        <input
                            id="login-password"
                            className="input bg-card pl-10 pr-10"
                            type={showPassword ? 'text' : 'password'}
                            placeholder="Enter your password"
                            value={form.password}
                            onChange={e => setForm({ ...form, password: e.target.value })}
                            required
                            autoComplete="current-password"
                        />
                        <button
                            type="button"
                            className="absolute inset-y-0 right-0 px-3 flex items-center text-muted hover:text-white transition-colors"
                            onClick={() => setShowPassword(!showPassword)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                    </div>
                </div>
                <button type="submit" className="btn-primary w-full justify-center mt-2" disabled={loading}>
                    <LogIn size={16} />
                    {loading ? 'Authenticating...' : 'Sign In'}
                </button>
            </form>

            <p className="text-center text-muted text-sm mt-5">
                Don't have an account?{' '}
                <Link to="/register" className="text-primary hover:text-accent font-medium transition-colors">Create account</Link>
            </p>
        </AuthLayout>
    )
}
