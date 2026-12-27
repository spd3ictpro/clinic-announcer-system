// ============================================
// PATIENT DISPLAY (second screen in the waiting area)
// Read-only: it follows what the staff page saves in this browser and never
// writes anything. The staff page makes the sound, so this page is silent.
// With a shared queue (installer build, several PCs) it follows the host PC instead, and
// this is the page that makes the sound.
// ============================================
const TEXT = {
    ms: {
        title: 'Sistem Panggilan Klinik',
        now: 'Sedang Dipanggil',
        recent: 'Panggilan Terdahulu',
        idleName: 'Sila tunggu nama anda dipanggil',
        idleNumber: 'Sila tunggu nombor anda dipanggil',
        full: 'Skrin penuh',
        sound: 'Klik untuk hidupkan bunyi',
        offline: 'Tiada sambungan ke PC utama'
    },
    en: {
        title: 'Clinic Calling System',
        now: 'Now Calling',
        recent: 'Previous Calls',
        idleName: 'Please wait for your name to be called',
        idleNumber: 'Please wait for your number to be called',
        full: 'Full screen',
        sound: 'Click to turn on the sound',
        offline: 'Not connected to the host PC'
    }
};
const RECENT_MAX = 3;
const FLASH_MS = 8000;

const $ = (id) => document.getElementById(id);

function read(key) {
    try {
        return JSON.parse(localStorage.getItem(key)) || {};
    } catch (e) {
        return {};
    }
}

// SHARED QUEUE: speaker.html, in a hidden frame, talks to the server and speaks
const SHARED = !!(window.CLINIC_CONFIG && window.CLINIC_CONFIG.shared);
let shared = { state: null, connected: false, sound: false };

function startShared() {
    const frame = document.createElement('iframe');
    frame.src = 'speaker.html';
    frame.hidden = true;
    frame.allow = 'autoplay';
    document.body.append(frame);
    window.addEventListener('message', (e) => {
        if (e.source !== frame.contentWindow) return;
        shared = e.data;
        update();
    });
    // Browsers allow sound after a click or key press on the page
    const soundOn = () => frame.contentWindow.postMessage('sound-on', location.origin);
    document.addEventListener('pointerup', soundOn);
    document.addEventListener('keydown', soundOn);
}

function readState() {
    const { state } = shared;
    const queue = state ? {
        currentlyCalling: state.display.current,
        calledList: state.display.recent,
        statsDate: new Date().toLocaleDateString('en-CA') // the server keeps today only
    } : SHARED ? {} : read('clinicQueue');
    const display = read('clinicDisplaySettings');
    // Same rules as callMode() and showQueueNumber() in script.js
    const mode = ['name', 'number', 'mix'].includes(display.callMode) ? display.callMode : 'number';
    // Yesterday's patients are never shown
    const today = queue.statsDate === new Date().toLocaleDateString('en-CA');
    return {
        // Patients read this screen, so it uses the announcement language
        lang: read('clinicVoiceSettings').announceLang === 'en' ? 'en' : 'ms',
        needsSound: SHARED && !!window.CLINIC_CONFIG.host && !!state && !shared.sound,
        offline: SHARED && !!state && !shared.connected,
        mode,
        showNumber: mode !== 'name' || !!display.showQueueNumber,
        clinic: typeof display.clinicName === 'string' ? display.clinicName : '',
        showRoom: display.useRoom === true,
        current: (today && queue.currentlyCalling) || null,
        recent: today && Array.isArray(queue.calledList) ? queue.calledList.slice(0, RECENT_MAX) : []
    };
}

// Large and small line for a patient: what the voice says first goes on top
function labels(p, s) {
    const number = formatTicket(p.ticket);
    if (s.mode === 'number' || !p.name) return [number, ''];
    if (s.mode === 'mix') return [number, p.name];
    return [p.name, s.showNumber ? number : ''];
}

const formatTicket = (n) => String(n).padStart(4, '0');

// Largest text that fits its box, so a name reads from across the room
function fitText() {
    document.querySelectorAll('.pd-fit').forEach(box => {
        const span = box.firstElementChild;
        if (!span.textContent || !box.clientHeight) return;
        let low = 12;
        let high = Math.ceil(box.clientHeight * 1.5); // capitals are shorter than the font size
        while (low < high) {
            const mid = Math.ceil((low + high) / 2);
            span.style.fontSize = `${mid}px`;
            if (span.offsetWidth <= box.clientWidth && span.offsetHeight <= box.clientHeight) low = mid;
            else high = mid - 1;
        }
        span.style.fontSize = `${low}px`;
    });
}

let lastState = '';
let lastCall = null; // null until the first render, so opening the page doesn't flash
let flashTimer;

function render() {
    const s = readState();
    const key = JSON.stringify(s);
    if (key === lastState) return;
    lastState = key;

    const text = TEXT[s.lang];
    document.documentElement.lang = s.lang;
    document.title = s.clinic || text.title;
    $('pd-title').textContent = s.clinic || text.title;
    $('pd-now-label').textContent = text.now;
    $('pd-recent-label').textContent = text.recent;
    $('pd-idle-text').textContent = s.mode === 'name' ? text.idleName : text.idleNumber;
    $('pd-full-text').textContent = text.full;
    $('pd-sound').hidden = !s.needsSound;
    $('pd-sound-text').textContent = text.sound;
    $('pd-offline').hidden = !s.offline;
    $('pd-offline').textContent = text.offline;

    const p = s.current;
    $('pd-call').hidden = !p;
    $('pd-idle').hidden = !!p;
    $('pd-now-label').hidden = !p;
    if (p) {
        const [main, sub] = labels(p, s);
        $('pd-who').textContent = main;
        $('pd-sub').textContent = sub;
        $('pd-sub-box').hidden = !sub;
        $('pd-sub-box').classList.toggle('is-long', [...sub].length > 20);
        const room = s.showRoom ? p.counter : '';
        $('pd-room').textContent = String(room || '').replace(/ (?=\d+$)/, '\u00a0'); // never the number alone on a line
        $('pd-room-box').hidden = !room;
    }

    $('pd-recent').replaceChildren(...s.recent.map(r => {
        const li = document.createElement('li');
        const line = (className, label) => {
            const el = document.createElement('div');
            const span = document.createElement('span');
            el.className = className;
            span.textContent = label;
            el.append(span);
            li.append(el);
        };
        const [main, sub] = labels(r, s);
        line('pd-fit pd-recent-main', main);
        if (sub) line('pd-recent-sub', sub);
        if (s.showRoom && r.counter) line('pd-fit pd-recent-room', r.counter);
        return li;
    }));
    // Faint empty boxes until there are three calls; before the first call of
    // the day the waiting message has the whole screen
    for (let i = s.recent.length; i < RECENT_MAX; i++) {
        const empty = document.createElement('li');
        empty.className = 'is-empty';
        empty.setAttribute('aria-hidden', 'true');
        $('pd-recent').append(empty);
    }
    const nothingYet = !p && s.recent.length === 0;
    $('pd-recent-panel').hidden = nothingYet;
    document.body.classList.toggle('is-waiting', nothingYet);

    fitText();

    // Flash on a new call and on every recall
    const call = p ? `${p.id}#${p.callCount}` : '';
    const card = $('pd-now');
    if (call !== lastCall) {
        clearTimeout(flashTimer);
        card.classList.remove('is-new');
        if (call && lastCall !== null) {
            void card.offsetWidth; // restart the animation
            card.classList.add('is-new');
            flashTimer = setTimeout(() => card.classList.remove('is-new'), FLASH_MS);
        }
    }
    lastCall = call;
}

// Same rule as applyMotion() in script.js
function applyMotion() {
    let saved = null;
    try { saved = localStorage.getItem('clinicAnimations'); } catch (e) { /* as Windows is set */ }
    const on = saved === 'on' || (saved !== 'off' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    document.documentElement.setAttribute('data-motion', on ? 'on' : 'off');
}

function applyTheme() {
    let pref = null;
    try { pref = localStorage.getItem('clinicTheme'); } catch (e) { /* stay light */ }
    const dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    document.querySelector('meta[name="theme-color"]').content = dark ? '#161c24' : '#0e7490';
}

function update() {
    applyMotion();
    render();
    applyTheme();
}

// Storage events are instant; the timer covers midnight and any
// browser that doesn't send them between file:// windows.
window.addEventListener('storage', update);
setInterval(update, 1000);
window.addEventListener('resize', fitText);
if (document.fonts) document.fonts.ready.then(fitText);

// Full screen: the button (shown when the mouse moves), a double-click, or F
function toggleFullscreen() {
    const change = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen();
    change.catch(() => { /* the browser refused: F11 still works */ });
}
$('pd-full').addEventListener('click', toggleFullscreen);
document.addEventListener('dblclick', (e) => {
    if (!e.target.closest('#pd-full, #pd-sound')) toggleFullscreen();
});
document.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey && !e.altKey) toggleFullscreen();
});

let mouseTimer;
function showControls() {
    document.body.classList.add('show-controls');
    clearTimeout(mouseTimer);
    mouseTimer = setTimeout(() => document.body.classList.remove('show-controls'), 4000);
}
document.addEventListener('pointermove', showControls);

// Stop the screen going to sleep while the display is open
async function keepAwake() {
    if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
    try { await navigator.wakeLock.request('screen'); } catch (e) { /* not allowed here */ }
}
document.addEventListener('visibilitychange', keepAwake);

if (SHARED) startShared();
update();
showControls();
keepAwake();
