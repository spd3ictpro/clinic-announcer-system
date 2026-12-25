// ============================================
// SHARED QUEUE LINK (server.py --shared)
// Keeps this page in step with the queue on the main PC. On its own, or in the
// offline install, SHARED is false and nothing here runs.
// ============================================
const SHARED = !!(window.CLINIC_CONFIG && window.CLINIC_CONFIG.shared);

const sharedLink = {
    STAFF_KEY: 'clinicStaffName',
    // This page, until it is reloaded
    page: Math.random().toString(36).slice(2) + Date.now().toString(36),
    pc: '',             // this browser, kept
    state: null,        // the last state from the server
    connected: false,
    role: 'display',
    listeners: [],
    source: null,
    lastSeen: 0,

    staff() {
        try { return localStorage.getItem(this.STAFF_KEY) || ''; } catch (e) { return ''; }
    },

    setStaff(name) {
        try { localStorage.setItem(this.STAFF_KEY, name); } catch (e) { /* storage unavailable */ }
        this.open();
    },

    onChange(listener) {
        this.listeners.push(listener);
    },

    notify() {
        this.listeners.forEach(listener => listener(this.state, this.connected));
    },

    start(role) {
        this.role = role;
        try {
            this.pc = localStorage.getItem('clinicPcId') || '';
            if (!this.pc) {
                this.pc = this.page;
                localStorage.setItem('clinicPcId', this.pc);
            }
        } catch (e) { this.pc = this.page; }
        this.open();
        // A main PC that was switched off doesn't close the connection
        setInterval(() => {
            const lost = performance.now() - this.lastSeen > 15000;
            if (lost || this.source.readyState === EventSource.CLOSED) {
                this.setConnected(false);
                this.open();
            }
        }, 5000);
    },

    open() {
        if (this.source) this.source.close();
        const query = new URLSearchParams({ role: this.role, pc: this.pc, page: this.page });
        if (this.role === 'staff') query.set('staff', this.staff());
        this.lastSeen = performance.now();
        const source = this.source = new EventSource(`api/events?${query}`);
        source.onmessage = (e) => {
            this.lastSeen = performance.now();
            this.connected = true;
            this.accept(JSON.parse(e.data), true);
        };
        source.addEventListener('ping', () => { this.lastSeen = performance.now(); });
        source.onerror = () => this.setConnected(false);
    },

    setConnected(on) {
        if (this.connected === on) return;
        this.connected = on;
        this.notify();
    },

    // Answers and live updates can arrive out of order: keep the newest
    accept(state, always = false) {
        const newer = !this.state || this.state.boot !== state.boot || state.version > this.state.version;
        if (newer) {
            this.state = state;
            this.saveSettings(state.settings);
        }
        if (newer || always) this.notify();
    },

    // The rest of the app reads settings from this browser, so copy them there
    saveSettings({ display, voice }) {
        try {
            localStorage.setItem('clinicDisplaySettings', JSON.stringify(display));
            localStorage.setItem('clinicVoiceSettings', JSON.stringify(voice));
        } catch (e) { /* storage unavailable */ }
    },

    async load() {
        const res = await fetch('api/state', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        this.accept(await res.json());
    },

    // Resolves when done. Otherwise throws an error whose `info` says why:
    // the server's answer, or { error: 'offline' }.
    async post(action, body) {
        let info = { error: 'offline' };
        try {
            const res = await fetch(`api/${action}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
                keepalive: true,
                signal: AbortSignal.timeout(8000)
            });
            const answer = await res.json();
            if (res.ok) {
                this.accept(answer);
                return;
            }
            info = answer;
        } catch (e) { /* not reachable */ }
        throw Object.assign(new Error(info.error), { info });
    }
};
