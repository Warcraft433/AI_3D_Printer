export const MODEL_SIZE = 640

export function letterbox(frameWidth, frameHeight) {
    const ratio = Math.min(MODEL_SIZE / frameWidth, MODEL_SIZE / frameHeight)
    const width = Math.round(frameWidth * ratio)
    const height = Math.round(frameHeight * ratio)
    return {
        width, height, frameWidth, frameHeight,
        left: Math.floor((MODEL_SIZE - width) / 2),
        top: Math.floor((MODEL_SIZE - height) / 2),
    }
}

export function decodeSpaghetti(tensor, layout, threshold) {
    // The audited checkpoint has six class scores after cx, cy, width and height.
    // Class 0 is the print defect. Classes 1–5 are unrelated objects.
    const { dims, data } = tensor
    const [, channels, anchors] = dims
    if (dims.length !== 3 || dims[0] !== 1 || channels !== 10 || data.length !== channels * anchors) {
        throw new Error('Unexpected model output')
    }

    const { width, height, frameWidth, frameHeight, left, top } = layout
    const scaleX = frameWidth / width
    const scaleY = frameHeight / height
    const clamp = (value, limit) => Math.min(limit, Math.max(0, value))
    const candidates = []
    for (let i = 0; i < anchors; i++) {
        const confidence = data[4 * anchors + i]
        if (!(confidence >= threshold)) continue
        let isSpaghetti = true
        for (let channel = 5; channel < channels; channel++) {
            if (data[channel * anchors + i] > confidence) {
                isSpaghetti = false
                break
            }
        }
        if (!isSpaghetti) continue
        const cx = data[i] - left
        const cy = data[anchors + i] - top
        const halfWidth = data[2 * anchors + i] / 2
        const halfHeight = data[3 * anchors + i] / 2
        const box = [
            clamp((cx - halfWidth) * scaleX, frameWidth),
            clamp((cy - halfHeight) * scaleY, frameHeight),
            clamp((cx + halfWidth) * scaleX, frameWidth),
            clamp((cy + halfHeight) * scaleY, frameHeight),
        ]
        if (box[2] > box[0] && box[3] > box[1]) {
            candidates.push({ box, confidence, label: 'Spaghetti', isPotentialSpaghetti: true })
        }
    }

    const detections = []
    for (const candidate of candidates.sort((a, b) => b.confidence - a.confidence)) {
        if (detections.every(detection => overlap(detection.box, candidate.box) <= 0.7)) {
            detections.push(candidate)
        }
        if (detections.length === 20) break
    }
    return { success: true, detections, defect_detected: detections.length > 0 }
}

function overlap(a, b) {
    const width = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]))
    const height = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]))
    const intersection = width * height
    const area = box => (box[2] - box[0]) * (box[3] - box[1])
    return intersection / (area(a) + area(b) - intersection)
}
