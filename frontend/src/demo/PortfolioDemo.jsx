import { useEffect, useMemo, useRef, useState } from 'react'
import { Activity, ArrowDownRight, ArrowRight, Box, Check, ChevronRight, CircleAlert, Clock3, Github, Layers3, Play, RotateCcw, ShieldCheck } from 'lucide-react'
import { jobs, sampleToolpath, scenarios } from './samples.js'
import './portfolio.css'

const repository = 'https://github.com/Warcraft433/AI_3D_Printer'

function Toolpath({ data, layer, topView }) {
    const canvas = useRef(null)

    useEffect(() => {
        const element = canvas.current
        const context = element.getContext('2d')
        if (!context) return

        function draw() {
            const { width, height } = element.getBoundingClientRect()
            const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
            element.width = width * pixelRatio
            element.height = height * pixelRatio
            context.scale(pixelRatio, pixelRatio)

            const scale = Math.min(width / 89, height / 66)
            const centerY = height * (topView ? 0.51 : 0.69)
            const project = (x, y, z) => topView
                ? [width / 2 + x * scale, centerY + z * scale]
                : [width / 2 + (x - z) * 0.82 * scale, centerY + ((x + z) * 0.39 - y) * scale]
            function line(from, to) {
                context.moveTo(...project(...from))
                context.lineTo(...project(...to))
            }

            context.strokeStyle = '#25404d'
            context.lineWidth = 1
            context.beginPath()
            for (let index = -32; index <= 32; index += 4) {
                line([-32, 0, index], [32, 0, index])
                line([index, 0, -32], [index, 0, 32])
            }
            context.stroke()

            const firstLayer = topView ? layer - 1 : 0
            for (let index = firstLayer; index < layer; index++) {
                const positions = data.layers[index].extPositions
                const active = index === layer - 1
                context.strokeStyle = active ? '#a5f9de' : `rgba(64, 222, 173, ${0.2 + 0.45 * index / layer})`
                context.lineWidth = active ? 1.65 : 0.85
                context.beginPath()
                for (let offset = 0; offset < positions.length; offset += 6) {
                    line(positions.subarray(offset, offset + 3), positions.subarray(offset + 3, offset + 6))
                }
                context.stroke()
            }
        }

        const observer = new ResizeObserver(draw)
        observer.observe(element)
        draw()
        return () => observer.disconnect()
    }, [data, layer, topView])

    return <canvas ref={canvas} role="img" aria-label={`Sample G-code toolpath, ${topView ? 'top' : 'isometric'} view, layer ${layer} of ${data.totalLayers}`} />
}

export default function PortfolioDemo() {
    const [jobIndex, setJobIndex] = useState(0)
    const [scenarioIndex, setScenarioIndex] = useState(1)
    const [step, setStep] = useState(0)
    const [playing, setPlaying] = useState(false)
    const [layerOverride, setLayerOverride] = useState(null)
    const [topView, setTopView] = useState(false)

    const job = jobs[jobIndex]
    const scenario = scenarios[scenarioIndex]
    const event = scenario.events[step]
    const lastStep = scenario.events.length - 1
    const data = useMemo(() => sampleToolpath(job), [job])
    const progress = scenarioIndex === 0 && step === lastStep ? 1 : 0.46 + Math.min(step, 1) * 0.12
    const layer = layerOverride ?? Math.round(progress * data.totalLayers)

    useEffect(() => {
        document.title = 'PrintGuard AI | Portfolio Demo'
    }, [])

    useEffect(() => {
        if (!playing) return
        if (step === lastStep) {
            setPlaying(false)
            return
        }
        const timer = window.setTimeout(() => setStep(step + 1), 1200)
        return () => window.clearTimeout(timer)
    }, [playing, step, lastStep])

    function reset() {
        setPlaying(false)
        setStep(0)
        setLayerOverride(null)
    }

    return (
        <div className="portfolio-demo">
            <header className="demo-topbar">
                <div className="demo-wrap demo-header">
                    <a className="demo-brand" href="/"><span className="demo-mark"><Box size={21} /></span>PrintGuard <span>AI</span></a>
                    <a className="demo-repo" href={repository}><Github size={17} /> GitHub <ArrowDownRight size={14} /></a>
                </div>
            </header>

            <main className="demo-wrap demo-main">
                <div className="demo-intro">
                    <div>
                        <div className="demo-label"><span className="demo-dot" /> Interactive portfolio demo</div>
                        <h1>3D print monitoring</h1>
                        <p>Replay a print failure and follow it from detection to a verified pause.</p>
                    </div>
                    <div className="demo-sample"><ShieldCheck size={17} /> Simulated data</div>
                </div>

                <div className="demo-workspace">
                    <section className="demo-panel demo-preview" aria-labelledby="preview-heading">
                        <div className="demo-panel-header">
                            <div><div className="demo-caption"><Layers3 size={14} /> G-code preview</div><h2 id="preview-heading">{job.name}</h2></div>
                            <div className="demo-switch" role="group" aria-label="Toolpath view">
                                <button type="button" aria-pressed={!topView} onClick={() => setTopView(false)}>Isometric</button>
                                <button type="button" aria-pressed={topView} onClick={() => setTopView(true)}>Top</button>
                            </div>
                        </div>
                        <div className="demo-canvas">
                            <Toolpath data={data} layer={layer} topView={topView} />
                            <span className="demo-file">{job.file}.gcode</span>
                            <span className="demo-height">Z {(layer * 0.2).toFixed(2)} mm</span>
                        </div>
                        <div className="demo-scrubber">
                            <label htmlFor="demo-layer">Preview layer</label>
                            <input id="demo-layer" type="range" min="1" max={data.totalLayers} value={layer} onChange={(change) => setLayerOverride(Number(change.target.value))} />
                            <output htmlFor="demo-layer">{layer} / {data.totalLayers}</output>
                        </div>
                    </section>

                    <section className="demo-panel demo-simulation" aria-labelledby="simulation-heading">
                        <div className="demo-caption"><Activity size={15} /> Simulation</div>
                        <h2 id="simulation-heading">Print event log</h2>
                        <label htmlFor="demo-scenario">Choose a scenario</label>
                        <select id="demo-scenario" value={scenarioIndex} onChange={(change) => { setScenarioIndex(Number(change.target.value)); reset() }}>
                            {scenarios.map((item, index) => <option key={item.name} value={index}>{item.name}</option>)}
                        </select>
                        <div className="demo-current" aria-live="polite">
                            <span>Printer status</span><strong className={`demo-status ${event.tone}`}><span className="demo-dot" />{event.status}</strong>
                        </div>
                        <ol className="demo-events" aria-label="Recorded events">
                            {scenario.events.slice(0, step + 1).map((entry, index) => (
                                <li key={entry.title} className={index === step ? 'current' : ''}>
                                    <span className="demo-event-icon">{entry.tone === 'warning' ? <CircleAlert size={14} /> : <Check size={14} />}</span>
                                    <div><strong>{entry.title}</strong><p>{entry.detail}</p></div>
                                </li>
                            ))}
                        </ol>
                        <div className="demo-actions">
                            <button className="demo-run" type="button" disabled={playing} onClick={() => { setStep(0); setLayerOverride(null); setPlaying(true) }}><Play size={16} />{playing ? 'Simulation running' : step ? 'Replay simulation' : 'Run simulation'}</button>
                            <button className="demo-reset" type="button" aria-label="Reset simulation" title="Reset simulation" onClick={reset}><RotateCcw size={17} /></button>
                        </div>
                    </section>
                </div>

                <section className="demo-jobs" aria-labelledby="sample-heading">
                    <h2 id="sample-heading">Sample print jobs</h2>
                    <div className="demo-job-list">
                        {jobs.map((item, index) => (
                            <button type="button" className="demo-job" key={item.file} aria-pressed={jobIndex === index} onClick={() => { setJobIndex(index); reset() }}>
                                <span className="demo-job-icon"><Box size={20} /></span>
                                <span><strong>{item.name}</strong><small>{item.material} <span>·</span> {item.profile}</small></span>
                                <span className="demo-duration"><Clock3 size={13} /> {item.duration}</span><ChevronRight className="demo-job-arrow" size={17} />
                            </button>
                        ))}
                    </div>
                </section>
                <footer className="demo-footer"><span>Spring Boot · React · FastAPI · YOLOv8</span><a href={repository}>Explore the full project <ArrowRight size={15} /></a></footer>
            </main>
        </div>
    )
}
