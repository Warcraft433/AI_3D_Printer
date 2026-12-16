import { frameSummary, pauseMessage } from '../services/monitoring.js'
import React, { useState, useEffect, useRef } from 'react'
import { Camera, CameraOff, AlertTriangle, ShieldCheck, Volume2, VolumeX, Eye, PauseCircle, Settings2 } from 'lucide-react'
import { usePrinter } from '../context/PrinterContext'
import api, { hostedCpu } from '../services/api'
import { createBrowserDetector } from '../services/browserDetectorSession'

export default function AIMonitoring() {
    const { isConnected, pausePrint } = usePrinter()

    // Camera State
    const [devices, setDevices] = useState([])
    const [selectedDeviceId, setSelectedDeviceId] = useState('')
    const [isStreaming, setIsStreaming] = useState(false)
    const [isStarting, setIsStarting] = useState(false)
    const [cameraError, setCameraError] = useState('')
    const [monitor, setMonitor] = useState("Camera off")
    const [isDetecting, setIsDetecting] = useState(false)

    // Detection State
    const [detections, setDetections] = useState([])
    const [defectAlert, setDefectAlert] = useState(null)
    const [audioAlertEnabled, setAudioAlertEnabled] = useState(true)
    const [confThreshold, setConfThreshold] = useState(0.35)
    const [defectLogs, setDefectLogs] = useState([])

    // DOM & Stream Refs
    const videoRef = useRef(null)
    const streamRef = useRef(null)
    const cameraRequest = useRef(0)
    const lastAlertSoundTime = useRef(0)
    const lastBrowserAlertTime = useRef(0)
    const alarmContext = useRef(null)
    const settings = useRef({ confThreshold, audioAlertEnabled })
    useEffect(() => { settings.current = { confThreshold, audioAlertEnabled } }, [confThreshold, audioAlertEnabled])

    // 1. Enumerate Available Cameras
    const getDevices = async () => {
        try {
            const allDevices = await navigator.mediaDevices?.enumerateDevices?.()
            return (allDevices || []).filter(device => device.kind === 'videoinput' && device.deviceId)
        } catch {
            return []
        }
    }
    useEffect(() => {
        let active = true
        getDevices().then(cameras => { if (active) setDevices(cameras) })
        return () => { active = false }
    }, [])

    // Load server-side history from the original monitoring workflow.
    useEffect(() => {
        api.get('/error-logs/')
            .then(res => {
                if (Array.isArray(res.data)) {
                    setDefectLogs(res.data.map(log => ({
                        id: log.id,
                        error_type: log.error_type,
                        confidence: log.confidence,
                        time: log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : 'Recorded'
                    })))
                }
            })
            .catch(err => console.warn('Could not fetch historical defect logs:', err.message))
    }, [])

    // 2. Start Camera Stream
    const startCamera = async (deviceId) => {
        stopCamera()
        const request = cameraRequest.current
        setCameraError('')
        setIsStarting(true)
        setMonitor("Connecting")
        // Mobile browsers require a user gesture to enable sound.
        if (settings.current.audioAlertEnabled && (window.AudioContext || window.webkitAudioContext)) {
            try {
                const AudioContext = window.AudioContext || window.webkitAudioContext
                alarmContext.current ??= new AudioContext()
                alarmContext.current.resume().catch(() => {})
            } catch {
                // Visual alerts remain available without audio.
            }
        }
        try {
            if (!navigator.mediaDevices?.getUserMedia) {
                throw new Error('Open PrintGuard in a browser with camera access, such as Safari or Chrome.')
            }
            const constraints = {
                video: {
                    width: { ideal: 640 },
                    height: { ideal: 480 },
                    ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } }),
                },
                audio: false
            }
            const stream = await navigator.mediaDevices.getUserMedia(constraints)
            if (request !== cameraRequest.current || !videoRef.current) {
                stream.getTracks().forEach(track => track.stop())
                return
            }
            streamRef.current = stream
            videoRef.current.srcObject = stream
            await videoRef.current.play()
            if (request !== cameraRequest.current) return
            setSelectedDeviceId(stream.getVideoTracks()[0]?.getSettings().deviceId || deviceId)
            setIsStreaming(true)
            setIsDetecting(true)
            const cameras = await getDevices()
            if (request === cameraRequest.current) setDevices(cameras)
        } catch (err) {
            if (request !== cameraRequest.current) return
            stopCamera()
            setMonitor("Camera unavailable")
            setCameraError(err.name === 'NotAllowedError'
                ? 'Allow camera access in your browser settings, then tap Start Camera again.'
                : err.message)
        } finally {
            if (request === cameraRequest.current) setIsStarting(false)
        }
    }

    // 3. Stop Camera Stream
    const stopCamera = () => {
        cameraRequest.current++
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop())
            streamRef.current = null
        }
        if (videoRef.current) {
            videoRef.current.srcObject = null
        }
        setMonitor("Camera off")
        setIsStarting(false)
        setIsStreaming(false)
        setIsDetecting(false)
        setDetections([])
        setDefectAlert(null)
    }

    // 4. Audio Alert Generator (Web Audio API - No external asset dependencies)
    const playDefectAlarm = () => {
        const ctx = alarmContext.current
        if (!settings.current.audioAlertEnabled || ctx?.state !== 'running') return
        const now = Date.now()
        if (now - lastAlertSoundTime.current < 5000) return // Cooldown 5s
        lastAlertSoundTime.current = now

        try {
            const osc = ctx.createOscillator()
            const gain = ctx.createGain()

            osc.type = 'sawtooth'
            osc.frequency.setValueAtTime(880, ctx.currentTime) // A5
            osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.4) // Drop to A4

            gain.gain.setValueAtTime(0.3, ctx.currentTime)
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4)

            osc.connect(gain)
            gain.connect(ctx.destination)

            osc.start()
            osc.stop(ctx.currentTime + 0.45)
        } catch (e) {
            console.warn('Audio playback error:', e)
        }
    }

    useEffect(() => {
        if (!isStreaming || !isDetecting) return

        const controller = new AbortController()
        const canvas = document.createElement('canvas')
        let detectInBrowser
        let timer
        let hasResult = false
        setMonitor(hostedCpu ? 'Loading on-device model…' : 'Connecting')

        const runDetection = async () => {
            const video = videoRef.current
            if (controller.signal.aborted) return
            try {
                if (document.hidden) return
                if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
                    setMonitor('Waiting for camera')
                    setDetections([])
                    return
                }
                const width = video.videoWidth
                const height = video.videoHeight
                const threshold = settings.current.confThreshold
                let result
                if (hostedCpu) {
                    if (!hasResult) setMonitor('Loading on-device model…')
                    detectInBrowser ??= createBrowserDetector(canvas, controller.signal)
                    result = await detectInBrowser(video, threshold)
                } else {
                    canvas.width = width
                    canvas.height = height
                    canvas.getContext('2d').drawImage(video, 0, 0, width, height)
                    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.8))
                    if (controller.signal.aborted) return
                    if (!blob) throw new Error('Could not capture a camera frame')
                    const formData = new FormData()
                    formData.append('frame', blob, 'webcam.jpg')
                    formData.append('confidence_threshold', threshold)
                    const res = await api.post('/dashboard/detect-frame/', formData, {
                        timeout: 20000, signal: controller.signal,
                    })
                    result = res.data
                }

                if (controller.signal.aborted) return
                const { newDetections, topDefect } = frameSummary(result, width, height)
                hasResult = true
                setMonitor('AI active')
                setDetections(newDetections)

                const now = Date.now()
                if (result.defect_detected && result.new_alert !== false &&
                    (!hostedCpu || now - lastBrowserAlertTime.current >= 10000)) {
                    if (hostedCpu) lastBrowserAlertTime.current = now
                    const time = result.timestamp || new Date(now).toLocaleTimeString()
                    setDefectAlert({
                        action: pauseMessage(result.action),
                        label: topDefect.label,
                        confidence: topDefect.confidence,
                        time,
                    })
                    playDefectAlarm()
                    setDefectLogs(prev => [{
                        id: now,
                        error_type: topDefect.label,
                        confidence: topDefect.confidence,
                        time,
                    }, ...prev.slice(0, 20)])
                }
            } catch (err) {
                if (controller.signal.aborted) return
                setMonitor('Monitoring unavailable')
                setDetections([])
                if (hostedCpu) {
                    console.warn('On-device monitoring failed:', err.message)
                    setCameraError('The AI model could not run. Stop the camera and retry, or open PrintGuard in Safari or Chrome.')
                    setIsDetecting(false)
                    controller.abort()
                }
            } finally {
                if (!controller.signal.aborted) timer = window.setTimeout(runDetection, 1200)
            }
        }
        runDetection()

        return () => {
            controller.abort()
            window.clearTimeout(timer)
        }
    }, [isStreaming, isDetecting])

    useEffect(() => () => {
        stopCamera()
        alarmContext.current?.close().catch(() => {})
        alarmContext.current = null
    }, [])

    return (
        <div className="mx-auto max-w-screen-2xl space-y-4 pb-6 sm:space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/20 text-primary border border-primary/30">
                            YOLOv8 Computer Vision
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${isStreaming ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-slate-700/50 text-slate-400'}`}>
                            {isStreaming ? 'LIVE WEBCAM' : 'CAMERA OFF'}
                        </span>
                    </div>
                    <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">AI Print Error Monitoring</h1>
                    <p className="text-sm text-muted">{hostedCpu
                        ? 'Detect spaghetti defects on this device. Video stays in your browser and alerts are shown in this session.'
                        : 'Monitor your print for spaghetti defects using a webcam.'}</p>
                </div>

                {/* Quick Controls */}
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-xl border border-border bg-surface p-2 sm:flex sm:flex-wrap sm:items-center sm:border-0 sm:bg-transparent sm:p-0">
                    {/* Camera Selector */}
                    {devices.length > 0 && (
                        <select
                            aria-label="Camera"
                            value={selectedDeviceId}
                            disabled={isStarting}
                            onChange={(e) => {
                                setSelectedDeviceId(e.target.value)
                                if (isStreaming) startCamera(e.target.value)
                            }}
                            className="bg-surface/80 border border-border text-white min-w-0 min-h-11 text-sm rounded-lg px-3 outline-none focus:border-primary"
                        >
                            <option value="">Preferred camera</option>
                            {devices.map((d, i) => (
                                <option key={d.deviceId || i} value={d.deviceId}>
                                    {d.label || `Camera ${i + 1}`}
                                </option>
                            ))}
                        </select>
                    )}

                    {/* Audio Alarm Toggle */}
                    <button
                        onClick={() => setAudioAlertEnabled(!audioAlertEnabled)}
                        aria-label={audioAlertEnabled ? "Mute Alarm" : "Enable Alarm"}
                        className={`col-start-2 row-start-1 grid min-h-11 min-w-11 place-items-center rounded-lg border transition-all ${audioAlertEnabled ? 'bg-primary/20 border-primary/40 text-primary' : 'bg-surface border-border text-slate-500'}`}
                    >
                        {audioAlertEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                    </button>

                    {/* Start/Stop Button */}
                    {!isStreaming && !isStarting ? (
                        <button
                            onClick={() => startCamera(selectedDeviceId)}
                            className="col-span-2 flex min-h-11 items-center justify-center gap-2 px-4 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-sm font-semibold rounded-lg shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
                        >
                            <Camera className="w-4 h-4" />
                            Start Camera
                        </button>
                    ) : (
                        <button
                            onClick={stopCamera}
                            className="col-span-2 flex min-h-11 items-center justify-center gap-2 px-4 bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-400 hover:to-red-500 text-white text-sm font-semibold rounded-lg shadow-lg shadow-red-500/20 transition-all cursor-pointer"
                        >
                            <CameraOff className="w-4 h-4" />
                            Stop Camera
                        </button>
                    )}
                </div>
            </div>

            {cameraError && <p role="alert" className="text-sm text-rose-300">{cameraError}</p>}

            {/* Defect Alert Banner */}
            {defectAlert && (
                <div className="bg-rose-500/10 border-2 border-rose-500/50 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-lg shadow-rose-500/20">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-rose-500/20 flex items-center justify-center text-rose-400 shrink-0">
                            <AlertTriangle className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className="font-bold text-rose-300 text-base">⚠️ DEFECT DETECTED: {defectAlert.label}</h3>
                            <p className="text-xs text-rose-200/80">
                                Confidence: <strong>{(defectAlert.confidence * 100).toFixed(0)}%</strong> · Detected at {defectAlert.time} · {defectAlert.action}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        {isConnected && (
                            <button
                                onClick={pausePrint}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg shadow cursor-pointer transition-all"
                            >
                                <PauseCircle className="w-4 h-4" />
                                Pause 3D Printer (M25)
                            </button>
                        )}
                        <button
                            onClick={() => setDefectAlert(null)}
                            className="px-3 py-1.5 bg-surface/80 hover:bg-surface text-slate-300 text-xs rounded-lg border border-border cursor-pointer transition-all"
                        >
                            Dismiss
                        </button>
                    </div>
                </div>
            )}

            {/* Video & AI Canvas Container */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-3 xl:gap-6">
                {/* Main Video Viewport */}
                <div className="min-w-0 xl:col-span-2 bg-surface border border-border/60 rounded-2xl p-2.5 sm:p-4 flex flex-col gap-3 shadow-xl">
                    <div className="relative aspect-video bg-slate-950 rounded-xl overflow-hidden flex items-center justify-center border border-white/5">
                        {/* Native Video Element */}
                        <video
                            ref={videoRef}
                            playsInline
                            muted
                            autoPlay
                            className={`absolute inset-0 w-full h-full object-contain ${!isStreaming ? 'opacity-0' : ''}`}
                        />

                        {/* Off-screen Overlay Bounding Boxes */}
                        {isStreaming && detections.length > 0 && (
                            <div className="absolute inset-0 pointer-events-none grid place-items-center">
                                <div className="relative max-h-full max-w-full" style={{ width: 'min(100%, ' + (videoRef.current.videoWidth / videoRef.current.videoHeight * 56.25) + '%)', aspectRatio: videoRef.current.videoWidth / videoRef.current.videoHeight }}>
                                    {detections.map((det, idx) => (
                                        <div
                                            key={idx}
                                            style={{
                                                position: 'absolute',
                                                left: `${det.box.norm_x1 * 100}%`,
                                                top: `${det.box.norm_y1 * 100}%`,
                                                width: `${(det.box.norm_x2 - det.box.norm_x1) * 100}%`,
                                                height: `${(det.box.norm_y2 - det.box.norm_y1) * 100}%`,
                                            }}
                                            className="border-2 border-rose-500 bg-rose-500/10 rounded transition-all"
                                        >
                                            <span className="absolute -top-6 left-0 bg-rose-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow whitespace-nowrap">
                                                {det.label} ({(det.confidence * 100).toFixed(0)}%)
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Standby Placeholder */}
                        {!isStreaming && (
                            <div className="flex flex-col items-center gap-2 p-3 text-center sm:gap-3 sm:p-6">
                                <div className="w-11 h-11 sm:w-16 sm:h-16 rounded-full bg-surface/80 border border-border flex items-center justify-center text-slate-500">
                                    <Camera className="w-8 h-8" />
                                </div>
                                <div>
                                    <h3 className="text-white font-semibold text-sm">Webcam is Inactive</h3>
                                    <p className="text-xs text-muted max-w-sm mt-1">
                                        Start the webcam to monitor your print.
                                    </p>
                                </div>
                            </div>
                        )}

                    </div>

                    <div className="grid gap-3 px-1 pb-1 text-sm sm:px-0">
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border/60 py-2">
                            <div className="flex items-center gap-2">
                                <span className="text-muted">Detection status</span>
                                <span role="status" className={monitor === "AI active" ? "text-emerald-400 font-medium" : "text-amber-400"}>
                                    {monitor}
                                </span>
                            </div>
                            {monitor === "AI active" && (
                                <span className="text-muted">{detections.length} {detections.length === 1 ? 'box' : 'boxes'}</span>
                            )}
                        </div>
                        <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 sm:grid-cols-[auto_minmax(4rem,1fr)_auto]">
                            <label htmlFor="detection-sensitivity" className="flex items-center gap-2 text-muted">
                                <Settings2 className="h-4 w-4" aria-hidden="true" />
                                Detection sensitivity
                            </label>
                            <input
                                id="detection-sensitivity"
                                type="range"
                                min="0.1"
                                max="0.9"
                                step="0.05"
                                value={confThreshold}
                                onChange={(e) => setConfThreshold(Number(e.target.value))}
                                className="col-span-2 row-start-2 h-9 w-full cursor-pointer accent-primary sm:col-span-1 sm:row-start-auto"
                            />
                            <span className="col-start-2 row-start-1 text-right font-semibold text-white sm:col-start-auto sm:row-start-auto">
                                {Math.round(confThreshold * 100)}%
                            </span>
                        </div>
                    </div>
                </div>

                {/* Defect Event Log & Status Panel */}
                <div className="space-y-4">
                    <div className="bg-surface border border-border/60 rounded-2xl p-4 shadow-xl flex flex-col h-full">
                        <div className="flex items-center justify-between pb-3 border-b border-border/40">
                            <div className="flex items-center gap-2">
                                <ShieldCheck className="w-4 h-4 text-primary" />
                                <h3 className="font-semibold text-white text-sm">AI Watchdog Log</h3>
                            </div>
                            <span className="text-[11px] text-muted">{defectLogs.length} Events</span>
                        </div>

                        <div className="mt-3 space-y-2 sm:max-h-[380px] sm:overflow-y-auto sm:pr-1">
                            {defectLogs.length === 0 ? (
                                <div className="text-center py-12 text-muted text-xs">
                                    <Eye className="w-8 h-8 mx-auto mb-2 opacity-40" />
                                    No defect alerts recorded in this session.
                                </div>
                            ) : (
                                defectLogs.map((log) => (
                                    <div
                                        key={log.id}
                                        className="bg-surface/60 border border-rose-500/20 hover:border-rose-500/40 rounded-lg p-2.5 text-xs transition-all flex items-center justify-between gap-2"
                                    >
                                        <div>
                                            <div className="font-semibold text-rose-300">{log.error_type}</div>
                                            <div className="text-[10px] text-muted">{log.time}</div>
                                        </div>
                                        <div className="text-right">
                                            <span className="px-2 py-0.5 bg-rose-500/20 text-rose-400 font-bold rounded text-[10px]">
                                                {(log.confidence * 100).toFixed(0)}%
                                            </span>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
