import { useEffect, useState } from 'react'
import { Box, Printer, ScanLine, AlertTriangle, Activity, Clock, Layers, TrendingUp, ArrowUpRight, Plus, Image } from 'lucide-react'
import { Link } from 'react-router-dom'
import PrintStudy from '../components/PrintStudy'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { motion, AnimatePresence } from 'framer-motion'
import api, { openSocket, hostedCpu } from '../services/api'

function StatCard({ icon: Icon, label, value, sub, to }) {
    return (
        <Link to={to} className="glass-card group hover:border-primary/50">
            <div className="flex items-center justify-between gap-1 text-muted text-xs sm:text-sm">
                {label}<Icon size={17} className="shrink-0 text-primary" />
            </div>
            <p className="mt-4 text-2xl font-semibold tabular-nums">{value ?? '—'}</p>
            <p className="mt-1 text-xs text-muted group-hover:text-primary">{sub}</p>
        </Link>
    )
}

export default function Dashboard() {
    const [stats, setStats] = useState(null)
    const [loading, setLoading] = useState(true)
    const [failed, setFailed] = useState(false)
    const [alert, setAlert] = useState(null)

    const chartData = stats?.weekly_chart || []
    const totalWeeklyActivity = chartData.reduce((acc, d) => acc + (d.models || 0) + (d.slicing || 0) + (d.prints || 0) + (d.defects || 0), 0)

    const fetchStats = () => {
        Promise.allSettled([
            api.get('/dashboard/stats/'),
            api.get('/dashboard/printer-status/')
        ]).then(([statsRes, printerRes]) => {
            const statsData = statsRes.status === 'fulfilled' ? statsRes.value.data : {}
            const printerData = printerRes.status === 'fulfilled' ? printerRes.value.data : {}
            setFailed(statsRes.status === 'rejected')
            setStats({ ...statsData, ...printerData, printerKnown: printerRes.status === 'fulfilled' })
        }).finally(() => setLoading(false))
    }

    useEffect(() => {
        fetchStats()
        const interval = setInterval(fetchStats, 10000)

        const socket = openSocket('/ws/dashboard/')

        socket.onmessage = (e) => {
            const data = JSON.parse(e.data)
            if (data.type === 'ai_defect_alert' || data.type === 'DETECTION_ALERT' || data.type === 'DEFECT_DETECTED') {
                const alertData = data.data
                if (data.type === 'ai_defect_alert') {
                    setAlert({
                        error_type: alertData.defect,
                        confidence: alertData.confidence,
                        action: alertData.action,
                        timestamp: alertData.timestamp,
                        image_url: alertData.image_url
                    })
                } else {
                    setAlert(alertData)
                }
                fetchStats()
                setTimeout(() => setAlert(null), 15000)
            }
        }

        return () => {
            clearInterval(interval)
            socket.close()
        }
    }, [])

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-6 relative pb-10"
        >
            {/* Real-time Alert Overlay */}
            <AnimatePresence>
                {alert && (
                    <motion.div
                        initial={{ x: 400, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        exit={{ x: 400, opacity: 0 }}
                        className="fixed top-20 right-3 z-50 w-96 max-w-[calc(100vw-1.5rem)]"
                    >
                        <div className="glass-card border-danger/80 bg-danger/20 p-6 shadow-2xl shadow-danger/40 backdrop-blur-xl">
                            <div className="flex items-center gap-4 mb-4">
                                <div className="bg-danger/20 p-3 rounded-full animate-pulse border border-danger/40">
                                    <AlertTriangle className="text-danger" size={32} />
                                </div>
                                <div className="flex-1">
                                    <p className="text-white font-black text-xl leading-tight uppercase tracking-tight">Defect Detected</p>
                                    <p className="text-danger-light text-sm font-bold opacity-90">{alert.error_type} ({alert.confidence} confidence)</p>
                                </div>
                            </div>

                            {alert.image_url ? (
                                <img src={alert.image_url} alt="Detection Visualization" className="w-full h-48 object-cover rounded-xl mb-4 border-2 border-danger/30 shadow-2xl" />
                            ) : (
                                <div className="w-full h-24 bg-surface/50 rounded-xl mb-4 flex flex-col items-center justify-center border border-border/30">
                                    <span className="text-2xl mb-1">⏸</span>
                                    <p className="text-xs text-muted font-bold uppercase tracking-widest">Check your printer</p>
                                </div>
                            )}

                            <div className="bg-white/5 p-4 rounded-xl border border-white/10 space-y-2">
                                <p className="text-xs text-muted font-bold uppercase tracking-widest">System Response</p>
                                <p className="text-sm text-white font-semibold flex items-center gap-2">
                                    <span className="w-2 h-2 rounded-full bg-danger shadow-[0_0_8px_#ff8585]" />
                                    {alert.action || "Check printer status"}
                                </p>
                            </div>

                            <button aria-label="Dismiss alert" onClick={() => setAlert(null)} className="absolute top-4 right-4 text-white hover:text-white transition-colors">✕</button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <section className="blueprint relative flex items-center overflow-hidden rounded-2xl border border-border p-5 sm:p-8">
                <div className="relative z-10">
                    <p className="eyebrow text-primary">PrintGuard AI</p>
                    <h2 className="mt-2 text-2xl sm:text-3xl font-semibold">Create a 3D model</h2>
                    <p className="mt-2 text-sm text-slate-300">Start with a description or turn an image into a mesh.</p>
                    <div className="mt-5 flex flex-wrap gap-2">
                        <Link className="btn-primary" to="/generate"><Plus size={17} />Text to 3D</Link>
                        <Link className="btn-ghost bg-card" to="/generate?mode=image"><Image size={16} />Image to 3D</Link>
                    </div>
                </div>
                <PrintStudy className="hidden md:block absolute right-[4%] h-[96%] w-auto max-w-[34%] object-contain" />
            </section>
            {failed && <div role="alert" className="flex flex-wrap items-center gap-3 text-warning text-sm">
                Activity is unavailable. <button className="btn-ghost" onClick={fetchStats}>Try again</button>
            </div>}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <StatCard icon={Box} label="Models" value={stats?.total_models} sub={stats?.ready_models != null ? stats.ready_models + ' ready' : 'Model history'} to="/history" />
                <StatCard icon={Layers} label="Slicing jobs" value={stats?.sliced_jobs ?? stats?.total_prints} sub="View queue" to="/print-queue" />
                <StatCard icon={ScanLine} label="Defect logs" value={alert ? 'Alert' : stats?.recent_errors} sub="AI monitoring" to="/ai-monitoring" />
                <StatCard icon={Printer} label="Printer" value={!stats?.printerKnown ? '—' : stats.simulated ? 'Virtual' : stats.printer_connected ? 'Connected' : 'Offline'} sub="Printer control" to="/printer-control" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 glass-card">
                    <div className="flex flex-wrap gap-4 items-center justify-between mb-6">
                        <div>
                            <h2 className="font-semibold flex items-center gap-2">
                                <TrendingUp size={18} className="text-primary" /> Weekly activity
                            </h2>
                            <p className="text-xs text-muted mt-1">Last 7 days</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                            <span className="text-secondary">● Models</span>
                            <span className="text-primary">● Slices</span>
                            <span className="text-danger">● Defects</span>
                            <span className="text-success">● Prints</span>
                        </div>
                    </div>
                    {loading ? (
                        <div className="h-[250px] w-full flex items-center justify-center text-muted text-xs">
                            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mr-2" />
                            Loading analytics...
                        </div>
                    ) : (
                        <div className="h-[250px] w-full relative">
                            {totalWeeklyActivity === 0 && (
                                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                                    <div className="px-4 py-2 rounded-lg bg-surface/80 border border-border/60 text-xs text-muted backdrop-blur-sm shadow-lg">
                                        {failed ? 'Activity unavailable' : 'Generate a model to see your first activity.'}
                                    </div>
                                </div>
                            )}
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart accessibilityLayer data={chartData}>
                                    <defs>
                                        <linearGradient id="colorSlices" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#ff914f" stopOpacity={0.3}/>
                                            <stop offset="95%" stopColor="#ff914f" stopOpacity={0}/>
                                        </linearGradient>
                                        <linearGradient id="colorDefects" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#ff8585" stopOpacity={0.3}/>
                                            <stop offset="95%" stopColor="#ff8585" stopOpacity={0}/>
                                        </linearGradient>
                                        <linearGradient id="colorPrints" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#4ade80" stopOpacity={0.3}/>
                                            <stop offset="95%" stopColor="#4ade80" stopOpacity={0}/>
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#34373e" vertical={false} />
                                    <XAxis dataKey="name" stroke="#a8afbb" fontSize={12} axisLine={false} tickLine={false} />
                                    <YAxis width={28} stroke="#a8afbb" fontSize={12} axisLine={false} tickLine={false} allowDecimals={false} />
                                    <Tooltip
                                        contentStyle={{ backgroundColor: '#191b1f', border: '1px solid #34373e', borderRadius: '8px' }}
                                        itemStyle={{ fontSize: '12px' }}
                                    />
                                    <Area type="monotone" dataKey="models" name="Models" stroke="#86befc" fill="none" strokeWidth={2} />
                                    <Area type="monotone" dataKey="slicing" name="Slices" stroke="#ff914f" fillOpacity={1} fill="url(#colorSlices)" strokeWidth={2} />
                                    <Area type="monotone" dataKey="defects" name="Defects" stroke="#ff8585" fillOpacity={1} fill="url(#colorDefects)" strokeWidth={2} />
                                    <Area type="monotone" dataKey="prints" name="Prints" stroke="#4ade80" fillOpacity={1} fill="url(#colorPrints)" strokeWidth={2} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>

                {/* Active Print Status */}
                <div className="glass-card flex flex-col">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-white font-semibold flex items-center gap-2">
                            <Printer size={18} className="text-primary" /> Active Job
                        </h2>
                    </div>
                    <div className="flex-1 flex flex-col justify-center">
                        {stats?.active_print ? (
                            <div className="space-y-4">
                                <div>
                                    <p className="text-xs text-muted font-bold uppercase tracking-widest mb-1">Model Prompt</p>
                                    <p className="text-slate-200 text-sm font-medium">{stats.active_print.model_prompt}</p>
                                </div>

                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-bold text-muted uppercase">Progress</span>
                                        <span className="text-sm font-bold text-white">{stats.active_print.progress}%</span>
                                    </div>
                                    <div className="w-full bg-surface rounded-full h-3 p-0.5 border border-border/50">
                                        <div
                                            className="progress-fill h-full rounded-full transition-all duration-1000"
                                            style={{ width: `${stats.active_print.progress}%` }}
                                        />
                                    </div>
                                </div>

                                <div className="pt-2 flex items-center justify-between">
                                    <span className={`status-badge border ${stats.active_print.status === 'paused' ? 'bg-warning/10 text-warning border-warning/25' : 'bg-success/10 text-success border-success/25'}`}>
                                        <span className={stats.active_print.status === 'printing' ? 'pulse-dot' : 'w-2 h-2 rounded-full bg-current'} /> {stats.active_print.status}
                                    </span>
                                    <div className="flex gap-2">
                                        <Link to="/print-queue" className="btn-ghost">Manage</Link>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="text-center py-8 text-muted">
                                <Printer size={48} className="mx-auto mb-4" />
                                <p className="text-sm font-medium">{loading ? 'Checking queue…' : failed ? 'Job status unavailable' : 'No active print'}</p>
                                <Link to="/print-queue" className="mt-3 inline-flex items-center gap-1 text-sm text-primary">View queue <ArrowUpRight size={15} /></Link>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Recent Logs */}
                <div className="glass-card">
                    <h2 className="text-white font-semibold mb-4 flex items-center gap-2">
                        <Clock size={18} className="text-primary" /> Recent events
                    </h2>
                    <div className="space-y-2">
                        {!stats?.recent_activity?.length && <p className="text-sm text-muted">{loading ? 'Loading…' : failed ? 'Events unavailable' : 'Model and print updates will appear here.'}</p>}
                        {stats?.recent_activity?.slice(0, 5).map((item, i) => (
                            <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-surface/30 border border-border/30 hover:bg-surface/50 transition-colors">
                                <div className={`mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0 ${item.status === 'ready' ? 'bg-success' : item.status === 'failed' ? 'bg-danger' : 'bg-warning'}`} />
                                <div className="flex-1 min-w-0">
                                    <p className="text-xs text-slate-300 font-medium truncate">{item.description}</p>
                                    <p className="text-xs text-muted font-bold uppercase mt-0.5">{new Date(item.time).toLocaleTimeString()}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <section className="glass-card">
                    <h2 className="font-semibold mb-4 flex items-center gap-2">
                        <Activity size={18} className="text-primary" /> Print monitoring
                    </h2>
                    <p className="text-sm text-muted mb-5">{hostedCpu
                        ? 'Check for spaghetti defects on this device. Camera video and alerts stay in this browser session.'
                        : 'Use a webcam to detect spaghetti defects during a print.'}</p>
                    <Link to="/ai-monitoring" className="btn-ghost"><ScanLine size={17} />Open monitoring</Link>
                </section>
            </div>
        </motion.div>
    )
}
