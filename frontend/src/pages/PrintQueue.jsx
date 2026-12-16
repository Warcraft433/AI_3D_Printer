import { Link } from 'react-router-dom'
import { useState, useEffect, useCallback } from 'react'
import { Printer, Clock, CheckCircle, XCircle, Pause, ArrowRight, Download, FileCode, Trash2, AlertTriangle, Layers } from 'lucide-react'
import api, { openSocket, getAuthenticatedUrl } from '../services/api'
import GCodePreviewModal from '../components/GCodePreviewModal'

const PIPE_STEPS = ['Model', 'Slicing', 'G-Code', 'Printer']

function PipelineStep({ label, active, done }) {
    return (
        <div className="flex flex-col sm:flex-row items-center gap-2">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-all ${done ? 'bg-success/20 border-success text-success' : active ? 'bg-primary/20 border-primary text-primary' : 'bg-surface border-border text-muted'}`}>
                {done ? <CheckCircle size={18} /> : label[0]}
            </div>
            <span className={`text-xs font-medium ${done ? 'text-success' : active ? 'text-primary' : 'text-muted'}`}>{label}</span>
        </div>
    )
}

const PAUSE_STATES = {
    REQUESTED: 'Pause requested',
    ALERT_ONLY: 'Alert recorded',
    REJECTED: 'Pause rejected',
    UNCONFIRMED: 'Pause unconfirmed',
    CONFIRMED: 'Pause confirmed',
    JOB_CHANGED: 'Job changed',
}

function PauseHistory({ jobId }) {
    const [entries, setEntries] = useState([])
    const [loading, setLoading] = useState(false)
    const [failed, setFailed] = useState(false)

    const refresh = async () => {
        setLoading(true)
        setFailed(false)
        try {
            const { data } = await api.get('/print-jobs/' + jobId + '/pause-history')
            setEntries(data)
        } catch {
            setFailed(true)
        } finally {
            setLoading(false)
        }
    }

    return (
        <details className="rounded-lg border border-border p-3 text-sm"
            onToggle={(event) => { if (event.currentTarget.open) refresh() }}>
            <summary className="cursor-pointer text-primary">Automatic pause history</summary>
            {loading ? <p role="status" className="mt-2 text-muted">Loading history</p>
                : failed ? <p role="alert" className="mt-2 text-danger">Could not load pause history.</p>
                : entries.length === 0 ? <p className="mt-2 text-muted">No defects recorded for this job.</p>
                : <ul className="mt-2 space-y-2">
                    {entries.map(entry => (
                        <li key={entry.id} className="border-t border-border pt-2">
                            <span className="font-medium">{PAUSE_STATES[entry.state]}</span>
                            <p className="text-xs text-muted">
                                Detected {new Date(entry.detectedAt).toLocaleString()} · {Math.round(entry.confidence * 100)}% confidence
                            </p>
                            {entry.requestedAt && <p className="text-xs text-muted">Requested {new Date(entry.requestedAt).toLocaleString()}</p>}
                            {entry.resolvedAt && <p className="text-xs text-muted">Resolved {new Date(entry.resolvedAt).toLocaleString()}</p>}
                            {entry.commandOutcome === 'pause_response_unavailable' && (
                                <p className="text-xs text-amber-400">OctoPrint did not return a pause response.</p>
                            )}
                        </li>
                    ))}
                </ul>}
            <button type="button" className="mt-2 text-xs text-primary" onClick={refresh} disabled={loading}>Refresh history</button>
        </details>
    )
}

function JobCard({ initialJob, onCancel, onUpdate, onPreview }) {
    const [job, setJob] = useState(initialJob)

    useEffect(() => {
        setJob(initialJob)
    }, [initialJob])

    useEffect(() => {
        // Only connect WebSocket for active print jobs (slicing, ready_to_print, printing, paused)
        if (['completed', 'failed', 'cancelled', 'queued'].includes(job.status)) {
            return
        }

        const socket = openSocket(`/ws/print-jobs/${job.id}/`)

        socket.onopen = () => console.log(`WS Connected for Job ${job.id}`)

        socket.onmessage = (event) => {
            const data = JSON.parse(event.data)
            setJob(prev => ({
                ...prev,
                status: data.status || prev.status,
                progress: data.progress !== undefined ? data.progress : prev.progress,
                temperatures: data.temperatures || prev.temperatures,
                error_detail: data.error_detail || prev.error_detail
            }))
            // Also bubble up if we want the parent to know
            if (onUpdate) onUpdate(job.id, data)
        }

        socket.onclose = () => console.log(`WS Disconnected for Job ${job.id}`)

        return () => {
            socket.close()
        }
    }, [job.id, job.status]) // Re-evaluate if status suddenly changes to active/inactive

    const startPrint = async () => {
        try {
            await api.post(`/print-jobs/${job.id}/start-print/`)
            setJob(prev => ({ ...prev, status: 'printing' }))
        } catch (err) {
            console.error('Failed to start print:', err)
            alert('Failed to start print: ' + (err.response?.data?.error || err.message))
        }
    }

    const statusCfg = {
        queued: 'bg-muted/10 text-muted border-muted/25',
        slicing: 'bg-primary/10 text-primary border-primary/25',
        ready_to_print: 'bg-warning/10 text-warning border-warning/25',
        printing: 'bg-success/10 text-success border-success/25',
        paused: 'bg-warning/10 text-warning border-warning/25',
        completed: 'bg-secondary/10 text-secondary border-secondary/25',
        failed: 'bg-danger/10 text-danger border-danger/25',
        cancelled: 'bg-muted/10 text-muted border-muted/25'
    }

    return (
        <div className="glass-card space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-white font-semibold truncate">{job.model_prompt || 'Print Job #' + job.id}</p>
                    <p className="text-muted text-xs mt-1">Added {new Date(job.created_at).toLocaleString()}</p>
                </div>
                <span className={`status-badge border flex-shrink-0 ${statusCfg[job.status] || statusCfg.queued}`}>
                    {(job.status === 'printing' || job.status === 'slicing') && <span className="pulse-dot" />}{job.status?.replaceAll('_', ' ')}
                </span>
            </div>

            {job.error_detail && (
                job.status === 'ready_to_print' || job.status === 'printing' || job.status === 'completed' ? (
                    <div className="text-xs text-amber-300 bg-amber-500/10 p-2.5 rounded-lg border border-amber-500/25 flex items-start gap-2">
                        <AlertTriangle size={14} className="flex-shrink-0 mt-0.5 text-amber-400" />
                        <div>
                            <span className="font-semibold text-amber-300">Slicer Advisory: </span>
                            <span className="text-amber-200/90">{job.error_detail.replace(/^\[Slicer (Warnings|Notice)\]\s*/, '')}</span>
                            <span className="block text-xs text-muted mt-0.5">Slicing succeeded with valid G-code instructions ready for download.</span>
                        </div>
                    </div>
                ) : job.status === 'cancelled' ? (
                    <div className="text-xs text-muted bg-surface/50 p-2 rounded border border-border/50">
                        {job.error_detail || 'Print job was cancelled.'}
                    </div>
                ) : (
                    <div className="text-xs text-danger bg-danger/10 p-2.5 rounded-lg border border-danger/25 flex items-start gap-2">
                        <XCircle size={14} className="flex-shrink-0 mt-0.5 text-danger" />
                        <div>
                            <span className="font-semibold text-danger">Slicing Failed: </span>
                            <span className="text-danger/90">{job.error_detail}</span>
                        </div>
                    </div>
                )
            )}

            {/* Pipeline */}
            <div className="grid grid-cols-4 sm:flex sm:flex-wrap gap-1">
                {PIPE_STEPS.map((s, i) => {
                    const activeIndex = job.status === 'printing' ? 3 : job.status === 'ready_to_print' ? 2 : job.status === 'slicing' ? 1 : 0;
                    const doneIndex = job.status === 'completed' ? 4 : activeIndex;

                    return (
                        <div key={s} className="flex items-center gap-1">
                            <PipelineStep label={s} done={i < doneIndex} active={i === activeIndex} />
                            {i < 3 && <ArrowRight size={14} className="hidden sm:block text-muted mx-1" />}
                        </div>
                    )
                })}
            </div>
            {/* Progress */}
            {job.status === 'printing' && (
                <div>
                    <div className="flex justify-between text-xs text-muted mb-1.5">
                        <span>Progress</span><span>{job.progress}%</span>
                    </div>
                    <div className="bg-surface rounded-full h-2">
                        <div className="progress-fill h-2 rounded-full transition-all" style={{ width: `${job.progress}%` }} />
                    </div>
                    {job.estimated_time && (
                        <p className="text-xs text-muted mt-1 flex items-center gap-1"><Clock size={11} /> ~{Math.ceil(job.estimated_time / 60)} min remaining</p>
                    )}
                    {job.temperatures && (
                        <div className="flex gap-4 mt-3 text-xs text-muted">
                            {job.temperatures.tool0 && (
                                <span>Ex: {Math.round(job.temperatures.tool0.actual)}° / {Math.round(job.temperatures.tool0.target)}°</span>
                            )}
                            {job.temperatures.bed && (
                                <span>Bed: {Math.round(job.temperatures.bed.actual)}° / {Math.round(job.temperatures.bed.target)}°</span>
                            )}
                        </div>
                    )}
                </div>
            )}

            <PauseHistory jobId={job.id} />

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-2">
                {job.status === 'ready_to_print' && !job.printer_profile_verified && (
                    <span className="text-xs text-amber-400">Printer profile unverified. Check settings and re-slice before printing.</span>
                )}
                {job.status === 'ready_to_print' && job.printer_profile_verified && (
                    <button onClick={startPrint} className="btn-primary text-xs flex-1 justify-center py-2">
                        <Printer size={14} /> Start Print
                    </button>
                )}
                {job.gcode_url && (
                    <>
                        <button
                            onClick={() => onPreview && onPreview(job)}
                            className="btn-ghost bg-surface text-xs text-primary border border-primary/20 hover:bg-primary/10 flex-auto justify-center py-2 flex items-center gap-1 whitespace-nowrap"
                            title="Interactive 3D G-code Toolpath Preview"
                        >
                            <Layers size={14} /> Preview
                        </button>
                        <a href={getAuthenticatedUrl(job.gcode_url)} download className="btn-ghost bg-surface text-xs text-primary border border-primary/20 hover:bg-primary/10 flex-auto justify-center py-2 flex items-center gap-1 whitespace-nowrap">
                            <Download size={14} /> G-Code
                        </a>
                    </>
                )}
                {(job.status === 'printing' || job.status === 'slicing' || job.status === 'ready_to_print') && (
                    <button onClick={() => onCancel(job.id)} className="btn-ghost text-xs text-danger border-danger/30 hover:bg-danger/10 flex-1 justify-center py-2">
                        <XCircle size={14} /> Cancel Job
                    </button>
                )}
            </div>
        </div>
    )
}

export default function PrintQueue() {
    const [error, setError] = useState(null)
    const [jobs, setJobs] = useState([])
    const [loading, setLoading] = useState(true)
    const [octoprintStatus, setOctoprintStatus] = useState(null) // null = checking, object = result
    const [previewJob, setPreviewJob] = useState(null)

    const fetchJobs = useCallback(() => {
        setError(null)
        api.get('/print-jobs/')
            .then(r => {
                const data = r.data
                if (Array.isArray(data)) {
                    setJobs(data)
                } else if (data && Array.isArray(data.results)) {
                    setJobs(data.results)
                } else {
                    setError("Unexpected response while loading jobs.")
                }
            })
            .catch(err => {
                setError('Could not load print jobs.')
            })
            .finally(() => setLoading(false))
    }, [])

    useEffect(() => { fetchJobs() }, [fetchJobs])

    // Poll OctoPrint connection status every 8 seconds
    useEffect(() => {
        const checkOctoPrint = () => {
            api.get('/dashboard/printer-status/')
                .then(r => setOctoprintStatus(r.data))
                .catch(() => setOctoprintStatus({ printer_connected: false, print_state: 'Unreachable' }))
        }
        checkOctoPrint()
        const interval = setInterval(checkOctoPrint, 8000)
        return () => clearInterval(interval)
    }, [])

    const cancelJob = async (id) => {
        try {
            await api.patch(`/print-jobs/${id}/`, { status: 'cancelled' })
        } catch { return setError('Could not cancel the job.') }
        fetchJobs()
    }

    const clearJobs = async () => {
        try {
            await api.post('/print-jobs/clear-finished/')
            fetchJobs()
        } catch (err) {
            setError('Could not clear finished jobs.')
        }
    }

    return (
        <div className="page-enter space-y-6">
            <div className="glass-card flex flex-wrap items-center gap-4">
                <Printer size={22} className="text-primary" />
                <div className="flex-1 min-w-[170px]">
                    <h2 className="font-semibold">{!octoprintStatus ? 'Checking printer…' :
                        octoprintStatus.print_state === 'Unreachable' ? 'Printer status unavailable' :
                        octoprintStatus.printer_connected ?
                            (octoprintStatus.simulated ? 'Virtual printer' : 'OctoPrint') + ' · ' + octoprintStatus.print_state :
                            'No printer connected'}</h2>
                    <p className="text-muted text-sm mt-1">Preview and download sliced G-code before printing.</p>
                </div>
                <Link to="/printer-control" className="btn-ghost">Printer control</Link>
                {jobs.some(j => ['completed', 'failed', 'cancelled'].includes(j.status)) && (
                    <button onClick={clearJobs} className="btn-ghost text-danger"><Trash2 size={14} /> Clear finished</button>
                )}
            </div>
            {error && <div role="alert" className="glass-card flex flex-wrap items-center gap-3 text-danger">
                {error}<button onClick={fetchJobs} className="btn-ghost">Refresh queue</button>
            </div>}

            {/* Jobs */}
            {loading ? (
                <div className="space-y-4">{[1, 2].map(i => <div key={i} className="h-40 rounded-xl bg-white/5 animate-pulse" />)}</div>
            ) : error && !jobs.length ? null : jobs.length === 0 ? (
                <div className="glass-card flex flex-col items-center justify-center py-20 text-muted">
                    <Printer size={48} className="mb-4 opacity-20" />
                    <p className="text-lg font-semibold text-white mb-1">Queue is empty</p>
                    <p className="text-sm">Slice a model to add it to the queue.</p>
                    <Link className="btn-primary mt-5" to="/history">Browse models</Link>
                </div>
            ) : (
                <div className="space-y-4">
                    {jobs.map(job => <JobCard key={job.id} initialJob={job} onCancel={cancelJob} onPreview={setPreviewJob} />)}
                </div>
            )}

            <GCodePreviewModal
                jobId={previewJob?.id}
                initialTitle={previewJob?.model_prompt}
                isOpen={Boolean(previewJob)}
                onClose={() => setPreviewJob(null)}
            />
        </div>
    )
}
