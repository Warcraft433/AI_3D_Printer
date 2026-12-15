import test from 'node:test'
import assert from 'node:assert/strict'
import { frameSummary, pauseMessage } from './src/services/monitoring.js'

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
