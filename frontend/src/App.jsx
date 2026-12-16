import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate, BrowserRouter } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { NotificationProvider } from './context/NotificationContext'
import { GenerationProvider } from './context/GenerationContext'
import { PrinterProvider } from './context/PrinterContext'
import MainLayout from './layout/MainLayout'

const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const GenerateModel = lazy(() => import('./pages/GenerateModel'))
const ModelHistory = lazy(() => import('./pages/ModelHistory'))
const AIMonitoring = lazy(() => import('./pages/AIMonitoring'))
const PrintQueue = lazy(() => import('./pages/PrintQueue'))
const Settings = lazy(() => import('./pages/Settings'))
const PrinterControl = lazy(() => import('./pages/PrinterControl'))
const GCodePreview = lazy(() => import('./pages/GCodePreview'))

function SessionStatus() {
    const { sessionError, retrySession } = useAuth()
    return (
        <main className="grid min-h-dvh place-items-center p-6">
            <div className="glass-card w-full max-w-sm space-y-3">
                <h1 className="font-semibold">PrintGuard AI</h1>
                {sessionError ? (
                    <>
                        <p role="alert" className="text-muted">Could not verify your session. Try again when the server is available.</p>
                        <button type="button" className="btn-primary" onClick={retrySession}>Try again</button>
                    </>
                ) : <p role="status" className="text-muted">Opening your workspace…</p>}
            </div>
        </main>
    )
}

function ProtectedRoute({ children }) {
    const { user, loading, sessionError } = useAuth()
    if (loading || sessionError) return <SessionStatus />
    if (!user) {
        return <Navigate to="/login" replace />
    }
    return children
}

function PublicRoute({ children }) {
    const { user, loading, sessionError } = useAuth()
    if (loading || sessionError) return <SessionStatus />
    if (user) {
        return <Navigate to="/" replace />
    }
    return children
}

export default function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
                <NotificationProvider>
                    <PrinterProvider>
                        <GenerationProvider>
                            <Suspense fallback={<div role="status" className="p-6">Loading…</div>}>
                                <Routes>
                                    <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
                                    <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />

                                    <Route path="/" element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
                                        <Route index element={<Dashboard />} />
                                        <Route path="generate" element={<GenerateModel />} />
                                        <Route path="image-to-3d" element={<Navigate to="/generate?mode=image" replace />} />
                                        <Route path="history" element={<ModelHistory />} />
                                        <Route path="ai-monitoring" element={<AIMonitoring />} />
                                        <Route path="printer-control" element={<PrinterControl />} />
                                        <Route path="print-queue" element={<PrintQueue />} />
                                        <Route path="gcode-preview/:jobId" element={<GCodePreview />} />
                                        <Route path="octoprint" element={<Navigate to="/printer-control" replace />} />
                                        <Route path="settings" element={<Settings />} />
                                    </Route>
                                    <Route path="*" element={<Navigate to="/" replace />} />
                                </Routes>
                            </Suspense>
                        </GenerationProvider>
                    </PrinterProvider>
                </NotificationProvider>
            </AuthProvider>
        </BrowserRouter>
    )
}
