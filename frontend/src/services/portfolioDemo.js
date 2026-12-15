import { AxiosError } from 'axios'
import { demoAsset } from './demoMode'

const sampleModel = {
    id: 1, prompt: 'Staunton Chess Knight', status: 'ready',
    file_path: 'sample.obj', file_url: demoAsset('sample.obj'), format: 'obj',
    generation_method: 'procedural_cad', source_type: 'procedural',
    is_procedural: true, generation_time: 1.2, created_at: new Date().toISOString(),
}
const makeJob = (id, model) => ({
    id, model, model_prompt: model.prompt, status: 'ready_to_print', progress: 100,
    gcode_url: demoAsset('sample.gcode'), gcode_path: 'sample.gcode',
    is_real_gcode: true, estimated_time: 900, created_at: new Date().toISOString(),
})
let nextModel = 2
let nextJob = 2
let models = [sampleModel]
let jobs = [makeJob(1, sampleModel)]
let logs = []
const history = new Map()
let settings = {}

function request(config) {
    const path = (config.url || '').replace(/\/$/, '')
    const method = config.method
    const payload = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
    return { path, method, payload }
}

async function dispatch({ path, method, payload }) {
    if (path === '/dashboard/stats') {
        return {
            total_models: models.length, ready_models: models.length, sliced_jobs: jobs.length,
            completed_prints: 0, recent_errors: logs.length,
            active_print: jobs.find(job => job.status === 'paused'),
            weekly_chart: [{ day: 'Demo session', slicing: jobs.length, defects: logs.length, prints: 0 }],
            recent_activity: logs.map(log => ({
                status: 'paused', description: 'Simulated defect pause', time: log.timestamp,
            })),
        }
    }
    if (path === '/dashboard/printer-status') return { connected: false, simulated: true }
    if (path === '/settings') {
        if (method === 'post') settings = { ...settings, ...payload }
        return settings
    }
    if (path === '/error-logs') return logs
    if (path === '/dashboard/detect-frame') {
        const job = jobs.find(item => item.id === 1) ?? jobs[0]
        const now = new Date()
        if (job && !history.has(job.id)) {
            job.status = 'paused'
            job.progress = 42
            history.set(job.id, [{
                id: job.id, state: 'CONFIRMED', confidence: 0.93,
                detectedAt: new Date(now - 800).toISOString(),
                requestedAt: new Date(now - 500).toISOString(), resolvedAt: now.toISOString(),
            }])
            logs = [{ id: job.id, error_type: 'Spaghetti', print_job_id: job.id,
                confidence: 0.93, timestamp: now.toISOString(), action_taken: 'paused' }, ...logs]
        }
        return { success: true, defect_detected: true, action: job ? 'paused' : 'alerted',
            detections: [{ label: 'Spaghetti', confidence: 0.93, isPotentialSpaghetti: true, box: [120, 100, 470, 410] }],
            timestamp: now.toLocaleTimeString() }
    }
    if (path === '/models/generate' || path === '/models/generate-from-image') {
        const model = {
            ...sampleModel, id: nextModel++, prompt: 'Chess Knight · sample result',
            created_at: new Date().toISOString(),
        }
        models = [model, ...models]
        return model
    }
    if (path === '/models') return models
    if (path === '/print-jobs/clear-finished') {
        jobs = jobs.filter(job => !['cancelled', 'completed', 'failed'].includes(job.status))
        return {}
    }
    if (path === '/print-jobs' && method === 'get') return jobs
    if (path === '/print-jobs' && method === 'post') {
        const model = models.find(item => item.id === Number(payload.model))
        if (!model) return undefined
        const job = makeJob(nextJob++, model)
        jobs = [job, ...jobs]
        return job
    }

    const [, type, id, action] = path.split('/')
    if (type === 'models') {
        const model = models.find(item => item.id === Number(id))
        if (method === 'delete') {
            models = models.filter(item => item.id !== Number(id))
            return {}
        }
        return model
    }
    if (type === 'print-jobs') {
        const job = jobs.find(item => item.id === Number(id))
        if (!job) return undefined
        if (action === 'pause-history') return history.get(job.id) || []
        if (action === 'gcode' || action === 'download-gcode') {
            const response = await fetch(demoAsset('sample.gcode'))
            if (!response.ok) throw new Error('Sample G-code unavailable')
            return response
        }
        if (method === 'patch' && payload.status === 'cancelled') job.status = 'cancelled'
        if (!action) return job
    }
    return undefined
}

export async function demoAdapter(config) {
    let data = await dispatch(request(config))
    if (data instanceof Response) data = config.responseType === 'blob' ? await data.blob() : await data.text()
    if (data === undefined) {
        throw new AxiosError('This operation is unavailable in the portfolio demo.', 'ERR_BAD_REQUEST', config)
    }
    return { data, status: 200, statusText: 'OK', headers: {}, config }
}
