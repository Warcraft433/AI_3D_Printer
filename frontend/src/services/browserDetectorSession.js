import { letterbox, MODEL_SIZE } from './browserDetector'

export function createBrowserDetector(canvas, signal) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('Could not prepare the camera frame')
    canvas.width = MODEL_SIZE
    canvas.height = MODEL_SIZE
    const worker = new Worker(new URL('./browserDetector.worker.js', import.meta.url), { type: 'module' })
    let pending

    const finish = (error, data) => {
        if (!pending) return
        const { resolve, reject, timer } = pending
        pending = null
        clearTimeout(timer)
        if (error) reject(error)
        else resolve(data)
    }
    worker.onmessage = ({ data }) => finish(data.error ? new Error(data.error) : null, data.result)
    worker.onerror = () => finish(new Error('The browser could not start the detector'))
    signal.addEventListener('abort', () => {
        worker.terminate()
        finish(signal.reason)
    }, { once: true })

    return (video, threshold) => {
        const layout = letterbox(video.videoWidth, video.videoHeight)
        ctx.fillStyle = '#727272'
        ctx.fillRect(0, 0, MODEL_SIZE, MODEL_SIZE)
        ctx.drawImage(video, layout.left, layout.top, layout.width, layout.height)
        const pixels = ctx.getImageData(0, 0, MODEL_SIZE, MODEL_SIZE).data
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => finish(new Error('The browser detector took too long')), 60000)
            pending = { resolve, reject, timer }
            worker.postMessage({ pixels, layout, threshold }, [pixels.buffer])
        })
    }
}
