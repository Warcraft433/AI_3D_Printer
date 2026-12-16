import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm'
import { decodeSpaghetti, MODEL_SIZE } from './browserDetector'
import modelUrl from '../assets/spaghetti-640.onnx?url'

env.wasm.numThreads = 1
env.wasm.wasmPaths = {
    mjs: new URL('../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs', import.meta.url).href,
    wasm: new URL('../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', import.meta.url).href,
}
let session

self.onmessage = async ({ data: { pixels, layout, threshold } }) => {
    try {
        session ??= await InferenceSession.create(modelUrl, { executionProviders: ['wasm'] })
        const count = MODEL_SIZE * MODEL_SIZE
        const input = new Float32Array(count * 3)
        for (let i = 0; i < count; i++) {
            input[i] = pixels[i * 4] / 255
            input[count + i] = pixels[i * 4 + 1] / 255
            input[count * 2 + i] = pixels[i * 4 + 2] / 255
        }
        const outputs = await session.run({
            [session.inputNames[0]]: new Tensor('float32', input, [1, 3, MODEL_SIZE, MODEL_SIZE]),
        })
        self.postMessage({ result: decodeSpaghetti(outputs[session.outputNames[0]], layout, threshold) })
    } catch (error) {
        self.postMessage({ error: error.message || 'Browser inference failed' })
    }
}
