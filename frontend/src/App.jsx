import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate, BrowserRouter, HashRouter } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { NotificationProvider } from './context/NotificationContext'
import { GenerationProvider } from './context/GenerationContext'
import { PrinterProvider } from './context/PrinterContext'
import { demoMode } from './services/demoMode'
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

function ProtectedRoute({ children }) {
    const { user, loading } = useAuth()
    if (loading) {
        return (
            <div className="min-h-screen bg-surface flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
        )
    }
    if (!user) {
        return <Navigate to="/login" replace />
    }
    return children
}

function PublicRoute({ children }) {
    const { user, loading } = useAuth()
    if (loading) {
        return (
            <div className="min-h-screen bg-surface flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
        )
    }
    if (user) {
        return <Navigate to="/" replace />
    }
    return children
}

export default function App() {
    const Router = demoMode ? HashRouter : BrowserRouter
    return (
        <Router>
            <AuthProvider>
                <NotificationProvider>
                    <PrinterProvider>
                        <GenerationProvider>
                            <Suspense fallback={<div role="status" className="p-6">Loading…</div>}>
                                <Routes>
                                    <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
                                    <Route path="/register" element={demoMode ? <Navigate to="/login" replace /> : <PublicRoute><Register /></PublicRoute>} />

                                    <Route path="/" element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
                                        <Route index element={<Dashboard />} />
                                        <Route path="generate" element={<GenerateModel />} />
                                        <Route path="image-to-3d" element={<Navigate to="/generate?mode=image" replace />} />
                                        <Route path="history" element={<ModelHistory />} />
                                        <Route path="ai-monitoring" element={<AIMonitoring />} />
                                        <Route path="printer-control" element={demoMode ? <Navigate to="/print-queue" replace /> : <PrinterControl />} />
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
        </Router>
    )
}
