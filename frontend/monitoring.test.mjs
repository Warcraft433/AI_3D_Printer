import test from 'node:test'
import assert from 'node:assert/strict'
import { frameSummary, pauseMessage } from './src/services/monitoring.js'
import { decodeSpaghetti, letterbox, MODEL_SIZE } from './src/services/browserDetector.js'

test('an outage is different from an empty frame', () => {
    assert.throws(() => frameSummary({ success: false }))
    assert.throws(() => frameSummary({ success: true, detections: [], defect_detected: true }))
    assert.deepEqual(frameSummary({ success: true, detections: [], defect_detected: false }).newDetections, [])
})

test('select the highest confidence defect and normalize pixel coordinates', () => {
    const detections = [0.99, 0.4, 0.82].map((confidence, i) => ({
        confidence, isPotentialSpaghetti: i > 0, box: [10, 20, 50, 80],
    }))
    const { topDefect } = frameSummary({ success: true, defect_detected: true, detections }, 100, 200)
    assert.equal(topDefect.confidence, 0.82)
    assert.deepEqual(topDefect.box, { norm_x1: 0.1, norm_x2: 0.5, norm_y1: 0.1, norm_y2: 0.4 })
})

test('only confirmed pauses are displayed as paused', () => {
    for (const action of ['pause_failed', 'pause_unconfirmed', 'alerted', undefined]) {
        assert.notEqual(pauseMessage(action), pauseMessage('paused'))
    }
})

test('browser detection removes portrait padding, suppresses duplicates and ignores unrelated classes', () => {
    const boxes = [
        [160, 160, 80, 80, 0.9, 0.1],
        [161, 160, 80, 80, 0.8, 0.1],
        [160, 260, 60, 60, 0.7, 0.95],
        [160, 80, 60, 60, 0.2, 0.1],
    ]
    const tensor = {
        dims: [1, 10, boxes.length],
        data: Float32Array.from(Array.from({ length: 10 }, (_, channel) =>
            boxes.map(box => (box[channel] ?? 0) * (channel < 4 ? MODEL_SIZE / 320 : 1))).flat()),
    }
    const portrait = letterbox(480, 640)
    const result = decodeSpaghetti(tensor, portrait, 0.35)
    assert.equal(result.defect_detected, true)
    assert.equal(result.detections.length, 1)
    assert.deepEqual(result.detections[0].box, [160, 240, 320, 400])
    assert.equal(decodeSpaghetti(tensor, portrait, 0.95).defect_detected, false)
    assert.throws(() => decodeSpaghetti({ ...tensor, dims: [1, 9, boxes.length] }, portrait, 0.35))
})
