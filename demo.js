const scenarios = {
    normal: ['Defect detected', 'Pause attempt saved before contacting OctoPrint', 'Matching print job confirmed paused'],
    duplicate: ['Three frames flag the same defect', 'The first frame creates the pause attempt. Later frames reuse it.', 'OctoPrint receives one pause command'],
    timeout: ['Defect detected and pause attempt saved', 'OctoPrint response times out. Pause remains unconfirmed.', 'A read-only check verifies the matching file is paused. The audit records the late confirmation.'],
};

const buttons = document.querySelectorAll('[data-mode]');
const timeline = document.getElementById('timeline');

for (const button of buttons) {
    button.addEventListener('click', () => {
        for (const option of buttons) option.setAttribute('aria-pressed', String(option === button));
        const entries = scenarios[button.dataset.mode].map((step) => {
            const item = document.createElement('li');
            item.textContent = step;
            return item;
        });
        timeline.replaceChildren(...entries);
    });
}
