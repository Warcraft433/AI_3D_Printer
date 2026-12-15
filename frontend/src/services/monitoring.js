export function frameSummary(data, width, height) {
    if (data?.success !== true || !Array.isArray(data.detections) || typeof data.defect_detected !== 'boolean') {
        throw new Error('Invalid inference response')
    }
    const newDetections = data.detections.map(det => {
        if (!Array.isArray(det.box) || det.box.length !== 4 || !det.box.every(Number.isFinite)) {
            throw new Error('Invalid detection coordinates')
        }
        const [x1, y1, x2, y2] = det.box
        return { ...det, box: {
            norm_x1: x1 / width, norm_x2: x2 / width,
            norm_y1: y1 / height, norm_y2: y2 / height,
        } }
    })
    const topDefect = newDetections.filter(det => det.isPotentialSpaghetti)
        .sort((a, b) => b.confidence - a.confidence)[0]
    if (data.defect_detected && !topDefect) throw new Error('Missing defect details')
    return { newDetections, topDefect }
}

export function pauseMessage(action) {
    switch (action) {
        case 'pause_requested': return 'Pause requested. Waiting for confirmation.'
        case 'paused': return 'Printer confirmed pause'
        case 'pause_failed': return 'Pause failed. Check the printer.'
        case 'pause_unconfirmed': return 'Pause unconfirmed. Check the printer.'
        default: return 'No automatic pause requested'
    }
}
