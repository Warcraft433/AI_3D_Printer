import { parseGCode } from '../utils/gcodeParser.js'

export const jobs = [
    { name: 'Calibration tower', file: 'calibration-tower', shape: 'round', layers: 96, material: 'PLA', profile: '0.20 mm', duration: '24 min' },
    { name: 'Cooling shroud', file: 'cooling-shroud', shape: 'oval', layers: 72, material: 'PETG', profile: '0.20 mm', duration: '38 min' },
    { name: 'Cable bracket', file: 'cable-bracket', shape: 'square', layers: 48, material: 'PLA', profile: '0.20 mm', duration: '17 min' },
]

const started = { title: 'Print started', detail: 'Sample printer begins the selected G-code.', status: 'Printing', tone: 'ok' }
const detected = { title: 'Spaghetti defect detected', detail: 'The sample detector reports 94% confidence.', status: 'Defect flagged', tone: 'warning' }
const requested = { title: 'Pause requested', detail: 'Spring Boot records one pause attempt for this print cycle.', status: 'Pause requested', tone: 'warning' }

export const scenarios = [
    { name: 'Healthy print', events: [
        started,
        { title: 'Frame analyzed', detail: 'The sample frame shows no defect.', status: 'Printing', tone: 'ok' },
        { title: 'Layer check passed', detail: 'Monitoring continues as the next layers print.', status: 'Printing', tone: 'ok' },
        { title: 'Print completed', detail: 'The job reached its final layer.', status: 'Completed', tone: 'ok' },
    ] },
    { name: 'Defect detected', events: [
        started, detected, requested,
        { title: 'Pause confirmed', detail: 'OctoPrint reports the matching G-code file is paused.', status: 'Paused', tone: 'warning' },
    ] },
    { name: 'Printer timeout', events: [
        started, detected, requested,
        { title: 'Confirmation timed out', detail: 'The audit keeps the pause unconfirmed. A follow-up check reads printer state without resending the command.', status: 'Unconfirmed', tone: 'warning' },
        { title: 'Pause confirmed on follow-up', detail: 'A later state check confirms the matching G-code file is paused.', status: 'Paused', tone: 'warning' },
    ] },
]

export function sampleToolpath(job) {
    const lines = ['; PrintGuard AI sample toolpath for visualization', 'G90', 'M83']
    for (let layer = 1; layer <= job.layers; layer++) {
        const progress = layer / job.layers
        const radius = 11 + 7 * (1 - progress) + 2.5 * Math.cos(progress * Math.PI * 4)
        const height = (layer * 0.2).toFixed(2)
        lines.push(';LAYER_CHANGE', `;Z:${height}`, `G0 Z${height}`)
        for (const [wall, offset] of [['External perimeter', 0], ['Perimeter', 0.85]]) {
            lines.push(`;TYPE:${wall}`)
            for (let point = 0; point <= 60; point++) {
                const angle = point * Math.PI / 30
                const x = Math.cos(angle)
                const y = Math.sin(angle)
                const shape = job.shape === 'square' ? Math.max(Math.abs(x), Math.abs(y)) : 1
                const width = job.shape === 'oval' ? 1.35 : 1
                const twist = job.shape === 'round' ? 1 + 0.09 * Math.cos(6 * angle + progress * 4) : 1
                const xPos = (100 + width * x * (radius - offset) * twist / shape).toFixed(3)
                const yPos = (100 + y * (radius - offset) * twist / shape).toFixed(3)
                lines.push(point === 0 ? `G0 X${xPos} Y${yPos}` : `G1 X${xPos} Y${yPos} E0.075`)
            }
        }
    }
    return parseGCode(lines.join('\n'))
}
