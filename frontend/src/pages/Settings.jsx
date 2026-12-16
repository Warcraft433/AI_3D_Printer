import { useState, useEffect } from 'react'
import { Cpu, HardDrive, Sliders, Save, Usb } from 'lucide-react'
import api, { hostedCpu } from '../services/api'

export default function Settings() {
    const [settings, setSettings] = useState({
        gpuMode: 'local',
        storagePath: 'media/users/{id}/generated_models',
        yoloThreshold: 70,
        printerIp: '127.0.0.1:5000',
        baudRate: 115200,
        cameraMode: 'user',
        connectionType: 'web_serial',
        autoSave: true,
        darkMode: true,
    })
    const [saving, setSaving] = useState(false)
    const [saved, setSaved] = useState(false)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const loadSettings = async () => {
            try {
                const res = await api.get('/settings/')
                if (res.data) {
                    setSettings(prev => ({ ...prev, ...res.data }))
                }
            } catch {
                const local = localStorage.getItem('printguard_settings')
                if (local) {
                    try {
                        setSettings(prev => ({ ...prev, ...JSON.parse(local) }))
                    } catch (e) {}
                }
            } finally {
                setLoading(false)
            }
        }
        loadSettings()
    }, [])

    const update = next => { setSettings(next); setSaved(false) }

    const handleSave = async () => {
        setSaving(true)
        try {
            await api.post('/settings/', settings)
            setSaved('Settings saved')
        } catch {
            setSaved("Saved on this device only. Server unavailable.")
        }
        try {
            localStorage.setItem('printguard_settings', JSON.stringify(settings))
        } catch {
            setSaved('Device storage unavailable. Reload to check server settings.')
        } finally {
            setSaving(false)
        }
    }

    if (loading) return <p role="status" className="text-muted">Loading settings…</p>

    return (
        <div className="page-enter space-y-6 max-w-4xl mx-auto">
            <div>
                <h2 className="text-2xl font-semibold">Workspace preferences</h2>
                <p className="text-sm text-muted mt-1">{hostedCpu
                    ? 'Hosted generation uses CPU and database storage. Local hardware and compute preferences apply to local setups.'
                    : 'Manage your printer connection, monitoring and file storage.'}</p>
            </div>
            {/* Hardware & Direct Printer Control */}
            <Section icon={Usb} title="Hardware & Printer Interface">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Primary Hardware Link" hint="Direct USB connection via browser Web Serial API">
                        <select
                            className="input"
                            aria-label="Hardware link" value={settings.connectionType}
                            onChange={e => update({ ...settings, connectionType: e.target.value })}
                        >
                            <option value="web_serial">USB · Web Serial</option>
                            <option value="octoprint">OctoPrint / Virtual server</option>
                        </select>
                    </Field>
                    <Field label="Serial Baud Rate" hint="Standard 3D printer serial baud rate">
                        <select
                            className="input"
                            aria-label="Serial baud rate" value={settings.baudRate}
                            onChange={e => update({ ...settings, baudRate: Number(e.target.value) })}
                        >
                            <option value={115200}>115200 (standard)</option>
                            <option value={250000}>250000 (high speed)</option>
                            <option value={57600}>57600 baud (Legacy)</option>
                        </select>
                    </Field>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="OctoPrint / Virtual Server IP" hint="Used when Network OctoPrint mode is enabled">
                        <input className="input" aria-label="OctoPrint server address" value={settings.printerIp} onChange={e => update({ ...settings, printerIp: e.target.value })} />
                    </Field>
                    <Field label="AI Monitoring Camera" hint="Direct browser camera capture">
                        <select
                            className="input"
                            aria-label="Monitoring camera" value={settings.cameraMode}
                            onChange={e => update({ ...settings, cameraMode: e.target.value })}
                        >
                            <option value="user">Front camera</option>
                            <option value="environment">Rear or external camera</option>
                        </select>
                    </Field>
                </div>

                <div className="rounded-xl px-4 py-3 bg-secondary/5 border border-secondary/20 text-secondary text-sm">
                    Use a compatible desktop browser for USB connections. Camera access requires permission.
                </div>
            </Section>

            {/* AI Monitoring */}
            <Section icon={Sliders} title="AI Monitoring (YOLOv8 nano)">
                <Field label={`Confidence Threshold: ${settings.yoloThreshold}%`} hint="Local detection preference. Adjust live sensitivity on the AI monitoring page.">
                    <input
                        type="range"
                        min="50"
                        max="99"
                        aria-label="Confidence threshold" value={settings.yoloThreshold}
                        onChange={e => update({ ...settings, yoloThreshold: Number(e.target.value) })}
                        className="w-full accent-primary mt-1"
                    />
                    <div className="flex justify-between text-xs text-muted mt-1">
                        <span>50% Sensitive</span>
                        <span>75% (Balanced)</span>
                        <span>99% Strict</span>
                    </div>
                </Field>
            </Section>

            {/* Compute & Generative 3D */}
            <Section icon={Cpu} title="Compute Settings">
                <Field label="3D Generation Compute Mode">
                    <div className="flex gap-2">
                        {['local', 'cloud'].map(mode => (
                            <button
                                key={mode} aria-pressed={settings.gpuMode === mode}
                                onClick={() => update({ ...settings, gpuMode: mode })}
                                className={`flex-1 py-2.5 rounded-lg text-sm font-semibold border transition-all capitalize ${settings.gpuMode === mode ? 'bg-primary/20 border-primary/50 text-primary' : 'border-border text-muted hover:text-white'}`}
                            >
                                {mode === 'local' ? 'Local GPU' : 'Cloud subprocess'}
                            </button>
                        ))}
                    </div>
                </Field>
                <Field label="Auto-save generated models to database">
                    <div className="flex items-center gap-3 mt-1">
                        <Toggle val={settings.autoSave} onChange={v => update({ ...settings, autoSave: v })} />
                        <span className="text-sm text-slate-300">{settings.autoSave ? 'Enabled' : 'Disabled'}</span>
                    </div>
                </Field>
            </Section>

            {/* Storage */}
            <Section icon={HardDrive} title="File Storage">
                <Field label="Model Storage Directory" hint="Storage location for sliced G-Code and 3D OBJ meshes">
                    <input className="input" aria-label="Model storage directory" value={settings.storagePath} onChange={e => update({ ...settings, storagePath: e.target.value })} />
                </Field>
            </Section>

            <div className="flex flex-wrap items-center gap-3 justify-end pt-2">
                <p role="status" className="text-sm text-muted">{saved}</p>
                <button disabled={saving} onClick={handleSave} className="btn-primary">
                    <Save size={16} />
                    {saving ? 'Saving…' : 'Save settings'}
                </button>
            </div>
        </div>
    )
}

const Section = ({ icon: Icon, title, children }) => (
    <div className="glass-card space-y-4">
        <h2 className="text-white font-semibold flex items-center gap-2">
            <Icon size={18} className="text-primary" /> {title}
        </h2>
        {children}
    </div>
)

const Field = ({ label, hint, children }) => (
    <div role="group" aria-label={label.replace(/:.*/, '')}>
        <p className="label">{label}</p>
        {children}
        {hint && <p className="text-xs text-muted mt-1">{hint}</p>}
    </div>
)

const Toggle = ({ val, onChange }) => (
    <button role="switch" aria-checked={val} aria-label="Auto-save generated models" onClick={() => onChange(!val)} className={`relative w-12 h-6 rounded-full transition-all ${val ? 'bg-primary' : 'bg-border'}`}>
        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${val ? 'left-6' : 'left-0.5'}`} />
    </button>
)
