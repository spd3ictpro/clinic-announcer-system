// ============================================
// LANGUAGE (UI text). Spoken announcements are always Malay.
// ============================================
const I18N = {
    en: {
        title: 'Clinic Calling System',
        appName: 'Clinic Calling System',
        nextUp: 'Next:',
        statusCalling: 'Calling',
        statusIdle: 'Idle',
        language: 'Language',
        languageHint: 'Language of the screens and messages',
        languageNote: 'Spoken announcements are always in Malay.',
        appearance: 'Appearance',
        themeLight: 'Light',
        themeDark: 'Dark',
        themeSystem: 'System',
        themeHint: 'Choose how the app looks. "System" follows your device\'s setting.',
        settings: 'Settings',
        darkTheme: 'Dark theme',
        moreSettings: 'More settings',
        settingsTitle: 'Settings - Clinic Calling System',
        backToQueue: 'Back to queue',
        yasminSection: 'Malay voice (Yasmin)',
        authorsPick: "Author's pick",
        recommended: 'Recommended',
        yasminRecoText: 'Recommended by the author for Malay announcements.',
        yasminInstalled: 'The Yasmin voice is installed and ready to use.',
        yasminViaHelper: 'Yasmin is available through the local voice helper (server.py).',
        yasminWindowsOnly: 'The Yasmin installer is for Windows computers only.',
        addPatient: 'Add Patient',
        patientName: 'Patient Name *',
        patientNamePh: 'Enter patient name',
        counter: 'Counter *',
        counterPh: 'e.g. Room 1',
        addToQueue: 'Add & Call',
        noWaiting: 'No patients waiting',
        calledToday: 'Called Today',
        goTo: 'Go to',
        ticket: 'Ticket',
        announceLang: 'Announcement language',
        announceMs: 'Malay (Bahasa Melayu)',
        announceEn: 'English',
        announceHint: 'The language spoken to patients. It is separate from the interface language.',
        noVoiceForLang: 'No {lang} voice is installed on this computer, so another voice is used and may sound wrong.',
        langNameMs: 'Malay',
        langNameEn: 'English',
        displaySettings: 'Display',
        showQueueNumber: 'Show queue number',
        showQueueNumberHint: 'Give each patient a number (#0001, #0002, …) on the Currently Calling card, the called list and notifications.',
        nowCallingPlain: 'Calling {name}',
        callByNumber: 'Call by queue number',
        callByNumberHint: 'Announce the number (e.g. “zero zero zero five”) instead of the patient’s name. Needs “Show queue number” to be on. Names are still shown on screen.',
        noCalled: 'No patients called yet',
        recallThis: 'Recall',
        arrivedTag: 'Arrived',
        noResponse: 'No response (CNA)',
        cnaTag: 'CNA',
        cnaTitle: 'Called, no answer',
        markedCna: '{name} marked CNA (no response after {n} calls)',
        calledAt: 'Last called {time}',
        calledTimes: 'Called {n}×',
        callNext: 'Call Next',
        clearAll: 'Clear All',
        currentlyCalling: 'Currently Calling',
        noneCalling: 'Add a patient to start calling',
        voiceSettings: 'Voice Settings',
        selectVoice: 'Select Voice',
        loadingVoices: 'Loading voices...',
        voiceNotSupported: 'Voice not supported',
        noVoices: 'No voices available',
        testVoice: 'Test Voice',
        stop: 'Stop',
        volume: 'Voice Volume',
        chimeVolume: 'Chime Volume',
        speechRate: 'Speech Rate',
        yasminOption: 'Microsoft Yasmin (Natural) - Malay (ms-MY)',
        yasminAsk: 'Want the Malay voice "Yasmin"?',
        yasminMissing: "It isn't installed on this computer yet.",
        yasminButton: 'Install Yasmin voice (Windows)',
        howToInstall: 'How to install',
        yasminStep1: 'Click the button above and open the downloaded <code>install-yasmin.bat</code>. If Windows says it "protected your PC", click <em>More info</em> &rarr; <em>Run anyway</em>.',
        yasminStep2: 'In the window that opens, click <em>Install</em> for both 32-bit and 64-bit, and allow the administrator prompt.',
        yasminStep3: 'Close and reopen your browser. Yasmin will be selected automatically.',
        yasminNote: "This uses NaturalVoiceSAPIAdapter, a free, unofficial add-on that makes Microsoft Edge's online voices available to Windows. Yasmin needs internet access, and the add-on may stop working after a Windows update.",
        statCalled: 'Called Today',
        statWaiting: 'Waiting Now',
        statPatients: 'Patients Today',
        statRecalls: 'Recalls Today',
        callNow: 'Call now',
        remove: 'Remove',
        addedAt: 'Added {time}',
        calledOnce: 'Called 1 time',
        calledMany: 'Called {n} times',
        lastCalled: 'Last called: {time}',
        justNow: 'Just now',
        recall: 'Recall Patient',
        arrived: 'Patient Arrived',
        needBoth: 'Please enter both patient name and counter',
        nowCalling: 'Calling {name} (#{ticket})',
        noneWaitingToast: 'No patients in waiting list',
        noCurrent: 'No patient is currently being called',
        recalling: 'Recalling {name} (Call #{n})',
        markedArrived: 'Marked {name} as arrived (called {n} times)',
        removed: 'Removed {name} from queue',
        undo: 'Undo',
        restored: 'Restored {name} to queue',
        cleared: 'Waiting list cleared',
        confirmClear: 'Clear all patients from waiting list?',
        compatTitle: 'Browser Compatibility Notice:',
        noSpeech: 'Your browser does not support voice announcements. The app will work without voice features.',
        noStorage: 'Your browser does not support saving data. Queue data will not persist.',
        voiceUnsupported: 'Voice synthesis is not supported in your browser.'
    },
    ms: {
        title: 'Sistem Panggilan Klinik',
        appName: 'Sistem Panggilan Klinik',
        nextUp: 'Seterusnya:',
        statusCalling: 'Memanggil',
        statusIdle: 'Sedia',
        language: 'Bahasa',
        languageHint: 'Bahasa untuk skrin dan mesej',
        languageNote: 'Pengumuman suara sentiasa dalam Bahasa Melayu.',
        appearance: 'Penampilan',
        themeLight: 'Cerah',
        themeDark: 'Gelap',
        themeSystem: 'Sistem',
        themeHint: 'Pilih rupa aplikasi. "Sistem" mengikut tetapan peranti anda.',
        settings: 'Tetapan',
        darkTheme: 'Tema gelap',
        moreSettings: 'Tetapan lain',
        settingsTitle: 'Tetapan - Sistem Panggilan Klinik',
        backToQueue: 'Kembali ke giliran',
        yasminSection: 'Suara Melayu (Yasmin)',
        authorsPick: 'Pilihan pembangun',
        recommended: 'Disyorkan',
        yasminRecoText: 'Disyorkan oleh pembangun untuk pengumuman Bahasa Melayu.',
        yasminInstalled: 'Suara Yasmin telah dipasang dan sedia digunakan.',
        yasminViaHelper: 'Yasmin tersedia melalui pembantu suara setempat (server.py).',
        yasminWindowsOnly: 'Pemasang Yasmin hanya untuk komputer Windows.',
        addPatient: 'Tambah Pesakit',
        patientName: 'Nama Pesakit *',
        patientNamePh: 'Masukkan nama pesakit',
        counter: 'Kaunter *',
        counterPh: 'cth. Bilik 1',
        addToQueue: 'Tambah & Panggil',
        noWaiting: 'Tiada pesakit menunggu',
        calledToday: 'Telah Dipanggil Hari Ini',
        goTo: 'Ke',
        ticket: 'Tiket',
        announceLang: 'Bahasa pengumuman',
        announceMs: 'Bahasa Melayu',
        announceEn: 'Bahasa Inggeris',
        announceHint: 'Bahasa yang dituturkan kepada pesakit. Ia berasingan daripada bahasa antara muka.',
        noVoiceForLang: 'Tiada suara {lang} dipasang pada komputer ini, jadi suara lain digunakan dan mungkin kedengaran tidak betul.',
        langNameMs: 'Melayu',
        langNameEn: 'Inggeris',
        displaySettings: 'Paparan',
        showQueueNumber: 'Papar nombor giliran',
        showQueueNumberHint: 'Beri setiap pesakit nombor (#0001, #0002, …) pada kad Sedang Dipanggil, senarai dipanggil dan pemberitahuan.',
        nowCallingPlain: 'Memanggil {name}',
        callByNumber: 'Panggil mengikut nombor giliran',
        callByNumberHint: 'Umumkan nombor (cth. “kosong kosong kosong lima”) dan bukannya nama pesakit. Memerlukan “Papar nombor giliran” dihidupkan. Nama masih dipaparkan pada skrin.',
        noCalled: 'Belum ada pesakit dipanggil',
        recallThis: 'Panggil Semula',
        arrivedTag: 'Telah tiba',
        noResponse: 'Tiada respons (CNA)',
        cnaTag: 'CNA',
        cnaTitle: 'Dipanggil, tiada jawapan',
        markedCna: '{name} ditandakan CNA (tiada respons selepas {n} panggilan)',
        calledAt: 'Dipanggil {time}',
        calledTimes: 'Dipanggil {n}×',
        callNext: 'Panggil Seterusnya',
        clearAll: 'Kosongkan Semua',
        currentlyCalling: 'Sedang Dipanggil',
        noneCalling: 'Tambah pesakit untuk mula memanggil',
        voiceSettings: 'Tetapan Suara',
        selectVoice: 'Pilih Suara',
        loadingVoices: 'Memuatkan suara...',
        voiceNotSupported: 'Suara tidak disokong',
        noVoices: 'Tiada suara tersedia',
        testVoice: 'Uji Suara',
        stop: 'Henti',
        volume: 'Kelantangan Suara',
        chimeVolume: 'Kelantangan Loceng',
        speechRate: 'Kelajuan Suara',
        yasminOption: 'Microsoft Yasmin (Natural) - Melayu (ms-MY)',
        yasminAsk: 'Mahu suara Melayu "Yasmin"?',
        yasminMissing: 'Suara ini belum dipasang pada komputer ini.',
        yasminButton: 'Pasang suara Yasmin (Windows)',
        howToInstall: 'Cara memasang',
        yasminStep1: 'Klik butang di atas dan buka fail <code>install-yasmin.bat</code> yang dimuat turun. Jika Windows memaparkan "protected your PC", klik <em>More info</em> &rarr; <em>Run anyway</em>.',
        yasminStep2: 'Dalam tetingkap yang terbuka, klik <em>Install</em> untuk kedua-dua 32-bit dan 64-bit, dan benarkan permintaan pentadbir.',
        yasminStep3: 'Tutup dan buka semula pelayar anda. Yasmin akan dipilih secara automatik.',
        yasminNote: 'Ini menggunakan NaturalVoiceSAPIAdapter, alat tambahan percuma yang tidak rasmi untuk menjadikan suara dalam talian Microsoft Edge tersedia kepada Windows. Yasmin memerlukan akses internet, dan alat ini mungkin berhenti berfungsi selepas kemas kini Windows.',
        statCalled: 'Dipanggil Hari Ini',
        statWaiting: 'Sedang Menunggu',
        statPatients: 'Pesakit Hari Ini',
        statRecalls: 'Panggilan Semula Hari Ini',
        callNow: 'Panggil sekarang',
        remove: 'Buang',
        addedAt: 'Ditambah {time}',
        calledOnce: 'Dipanggil 1 kali',
        calledMany: 'Dipanggil {n} kali',
        lastCalled: 'Panggilan terakhir: {time}',
        justNow: 'Sebentar tadi',
        recall: 'Panggil Semula',
        arrived: 'Pesakit Telah Tiba',
        needBoth: 'Sila masukkan nama pesakit dan kaunter',
        nowCalling: 'Memanggil {name} (#{ticket})',
        noneWaitingToast: 'Tiada pesakit dalam senarai menunggu',
        noCurrent: 'Tiada pesakit sedang dipanggil',
        recalling: 'Memanggil semula {name} (Panggilan #{n})',
        markedArrived: '{name} ditandakan telah tiba (dipanggil {n} kali)',
        removed: '{name} dibuang daripada giliran',
        undo: 'Buat asal',
        restored: '{name} dipulihkan ke giliran',
        cleared: 'Senarai menunggu dikosongkan',
        confirmClear: 'Kosongkan semua pesakit daripada senarai menunggu?',
        compatTitle: 'Notis Keserasian Pelayar:',
        noSpeech: 'Pelayar anda tidak menyokong pengumuman suara. Aplikasi masih berfungsi tanpa suara.',
        noStorage: 'Pelayar anda tidak menyokong penyimpanan data. Data giliran tidak akan disimpan.',
        voiceUnsupported: 'Sintesis suara tidak disokong dalam pelayar anda.'
    }
};

let currentLang = 'en';
try {
    if (localStorage.getItem('clinicLanguage') === 'ms') currentLang = 'ms';
} catch (e) { /* storage unavailable */ }

function t(key, vars) {
    let text = (I18N[currentLang] && I18N[currentLang][key]);
    if (text === undefined) text = I18N.en[key];
    if (text === undefined) text = key;
    if (vars) {
        for (const name in vars) text = text.split(`{${name}}`).join(vars[name]);
    }
    return text;
}

function applyLanguage() {
    document.documentElement.lang = currentLang;
    document.title = t(document.body.dataset.titleKey || 'title');
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    document.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
}

// ============================================
// THEME (light / dark / follow the device)
// ============================================
const THEME_KEY = 'clinicTheme';
const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

function getThemePref() {
    try {
        const saved = localStorage.getItem(THEME_KEY);
        if (saved === 'dark' || saved === 'system') return saved;
    } catch (e) { /* storage unavailable */ }
    return 'light';
}

function applyTheme() {
    const pref = getThemePref();
    const dark = pref === 'dark' || (pref === 'system' && darkQuery && darkQuery.matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#161c24' : '#0e7490');
}

// "System" follows the device live, e.g. when it switches to dark at night
if (darkQuery && darkQuery.addEventListener) {
    darkQuery.addEventListener('change', () => {
        if (getThemePref() === 'system') applyTheme();
    });
}

function escapeHtml(text) {
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Undo the HTML-escaping that older versions applied before saving names
function decodeEntities(text) {
    const area = document.createElement('textarea');
    area.innerHTML = text;
    return area.value;
}

function todayKey() {
    return new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
}

// ============================================
// BROWSER COMPATIBILITY CHECK
// ============================================
function checkBrowserCompatibility() {
    const warnings = [];

    if (!('speechSynthesis' in window)) warnings.push(t('noSpeech'));
    if (!('localStorage' in window)) warnings.push(t('noStorage'));

    if (warnings.length > 0) {
        const warningDiv = document.createElement('div');
        warningDiv.className = 'browser-warning';
        warningDiv.setAttribute('role', 'alert');
        warningDiv.innerHTML = `
            <strong><i class="fas fa-exclamation-triangle" aria-hidden="true"></i> ${escapeHtml(t('compatTitle'))}</strong>
            <ul>${warnings.map(w => `<li>${escapeHtml(w)}</li>`).join('')}</ul>
        `;
        document.querySelector('.container').prepend(warningDiv);
        warningDiv.style.display = 'block';
    }
}

// ============================================
// STATE MANAGEMENT
// ============================================
const CALLED_LIST_MAX = 50;
const STORAGE_VERSION = 2; // 2 = names stored as plain text (not HTML-escaped)

class QueueManager {
    constructor() {
        this.currentlyCalling = null;
        this.calledList = [];
        this.totalCalled = 0;
        this.totalRecalls = 0;
        this.ticketCounter = 0;
        this.statsDate = todayKey();

        this.loadFromStorage();
        this.rolloverIfNewDay();
    }

    loadFromStorage() {
        try {
            const saved = localStorage.getItem('clinicQueue');
            if (!saved) return;
            const data = JSON.parse(saved);

            this.currentlyCalling = data.currentlyCalling || null;
            this.calledList = Array.isArray(data.calledList) ? data.calledList : [];
            this.totalCalled = data.totalCalled || 0;
            this.totalRecalls = data.totalRecalls || 0;
            this.ticketCounter = data.ticketCounter || 0;
            this.statsDate = data.statsDate || todayKey();

            const everyone = [];
            if (this.currentlyCalling) everyone.push(this.currentlyCalling);

            if (data.version !== STORAGE_VERSION) {
                everyone.forEach(p => {
                    p.name = decodeEntities(p.name);
                    p.counter = decodeEntities(p.counter);
                });
            }

            // Names and rooms are shown in capitals (older entries were saved as typed)
            everyone.push(...this.calledList);
            everyone.forEach(p => {
                p.name = String(p.name).toLocaleUpperCase();
                p.counter = String(p.counter).toLocaleUpperCase();
            });

            // Patients saved before ticket numbers existed
            everyone.forEach(p => {
                if (!p.ticket) p.ticket = ++this.ticketCounter;
            });
        } catch (e) {
            console.warn('Failed to load from localStorage:', e);
        }
    }

    saveToStorage() {
        try {
            localStorage.setItem('clinicQueue', JSON.stringify({
                version: STORAGE_VERSION,
                currentlyCalling: this.currentlyCalling,
                calledList: this.calledList,
                totalCalled: this.totalCalled,
                totalRecalls: this.totalRecalls,
                ticketCounter: this.ticketCounter,
                statsDate: this.statsDate
            }));
        } catch (e) {
            console.warn('Failed to save to localStorage:', e);
        }
    }

    // Daily statistics and ticket numbers start again each new day
    rolloverIfNewDay() {
        const today = todayKey();
        if (this.statsDate === today) return;

        this.statsDate = today;
        this.totalCalled = 0;
        this.totalRecalls = 0;
        this.calledList = [];

        // Keep tickets unique against patients who are still here from yesterday
        const everyone = [];
        if (this.currentlyCalling) everyone.push(this.currentlyCalling);
        this.ticketCounter = everyone.reduce((max, p) => Math.max(max, p.ticket || 0), 0);

        this.saveToStorage();
    }

    addPatient(name, counter) {
        this.rolloverIfNewDay();

        const nameEl = document.getElementById('patient-name');
        const counterEl = document.getElementById('counter-name');
        const cleanName = name.trim().replace(/\s+/g, ' ').toLocaleUpperCase();
        const cleanCounter = counter.trim().replace(/\s+/g, ' ').toLocaleUpperCase();

        const missing = [];
        if (!cleanName) missing.push(nameEl);
        if (!cleanCounter) missing.push(counterEl);

        if (missing.length > 0) {
            missing.forEach(el => {
                el.classList.add('input-error');
                el.setAttribute('aria-invalid', 'true');
            });
            missing[0].focus();
            this.showNotification(t('needBoth'), 'error');
            return false;
        }

        const patient = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            ticket: ++this.ticketCounter,
            name: cleanName,
            counter: cleanCounter,
            addedTime: new Date().toLocaleTimeString(),
            callCount: 0
        };

        // A new patient is called straight away; whoever was being called
        // moves into today's called list.
        this.startCall(patient);
        this.showNotification(showQueueNumber()
            ? t('nowCalling', { name: patient.name, ticket: formatTicket(patient.ticket) })
            : t('nowCallingPlain', { name: patient.name }), 'success');
        return patient;
    }

    // Move whoever is being called into today's called list (most recent first)
    archiveCurrent(arrived, noResponse) {
        if (!this.currentlyCalling) return;
        this.currentlyCalling.arrived = !!arrived;
        this.currentlyCalling.noResponse = !!noResponse;
        this.calledList.unshift(this.currentlyCalling);
        if (this.calledList.length > CALLED_LIST_MAX) this.calledList.length = CALLED_LIST_MAX;
        this.currentlyCalling = null;
    }

    startCall(patient) {
        this.archiveCurrent(false);
        this.currentlyCalling = patient;
        patient.callCount = 1;
        patient.lastCalledTime = new Date().toLocaleTimeString();
        this.totalCalled++;
        this.saveToStorage();
        return patient;
    }

    // Call someone from the called list again
    recallFromList(id) {
        this.rolloverIfNewDay();

        const index = this.calledList.findIndex(p => String(p.id) === String(id));
        if (index === -1) return null;

        const [patient] = this.calledList.splice(index, 1);
        this.archiveCurrent(false);

        patient.arrived = false;
        patient.noResponse = false;
        patient.callCount = (patient.callCount || 1) + 1;
        patient.lastCalledTime = new Date().toLocaleTimeString();
        this.currentlyCalling = patient;
        this.totalRecalls++;
        this.saveToStorage();

        this.showNotification(t('recalling', { name: patient.name, n: patient.callCount }), 'warning');
        return patient;
    }

    recallPatient() {
        if (!this.currentlyCalling) {
            this.showNotification(t('noCurrent'), 'error');
            return null;
        }

        this.currentlyCalling.callCount = (this.currentlyCalling.callCount || 1) + 1;
        this.currentlyCalling.lastCalledTime = new Date().toLocaleTimeString();
        this.totalRecalls++;

        this.showNotification(
            t('recalling', { name: this.currentlyCalling.name, n: this.currentlyCalling.callCount }), 'warning');
        this.saveToStorage();
        return this.currentlyCalling;
    }

    // Patient did not answer: keep them in today's list with a CNA label
    markNoResponse() {
        if (!this.currentlyCalling) {
            this.showNotification(t('noCurrent'), 'error');
            return false;
        }

        const name = this.currentlyCalling.name;
        const calls = this.currentlyCalling.callCount || 1;

        this.archiveCurrent(false, true);
        this.saveToStorage();

        this.showNotification(t('markedCna', { name, n: calls }), 'warning');
        return true;
    }

    markPatientArrived() {
        if (!this.currentlyCalling) {
            this.showNotification(t('noCurrent'), 'error');
            return false;
        }

        const name = this.currentlyCalling.name;
        const calls = this.currentlyCalling.callCount || 1;

        this.archiveCurrent(true);
        this.saveToStorage();

        this.showNotification(t('markedArrived', { name, n: calls }), 'success');
        return true;
    }

    showNotification(message, type, action, duration = 3000) {
        const container = document.getElementById('toast-container');
        container.innerHTML = '';

        const icons = {
            success: 'check-circle',
            error: 'exclamation-circle',
            warning: 'exclamation-triangle',
            info: 'info-circle'
        };

        const notification = document.createElement('div');
        notification.className = `notification ${type}`;

        const icon = document.createElement('i');
        icon.className = `fas fa-${icons[type] || icons.info}`;
        icon.setAttribute('aria-hidden', 'true');

        const text = document.createElement('span');
        text.textContent = message;

        notification.append(icon, text);

        if (action) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'notification-action';
            button.textContent = action.label;
            button.addEventListener('click', () => {
                notification.remove();
                action.onClick();
            });
            notification.append(button);
        }

        container.append(notification);
        setTimeout(() => notification.remove(), duration);
    }

    bindEvents() {
        // Called list: recall button
        document.getElementById('called-list').addEventListener('click', (e) => {
            const item = e.target.closest('.queue-item');
            if (!item || !e.target.closest('.recall-btn')) return;
            const patient = this.recallFromList(item.dataset.id);
            if (patient) {
                speechEngine.callPatient(patient.name, patient.counter, true, patient.ticket);
                this.updateUI();
            }
        });

        // Currently calling: recall / arrived buttons
        document.getElementById('calling-display').addEventListener('click', (e) => {
            if (e.target.closest('#recall-patient')) {
                const patient = this.recallPatient();
                if (patient) {
                    speechEngine.callPatient(patient.name, patient.counter, true, patient.ticket);
                    this.updateUI();
                }
            } else if (e.target.closest('#no-response')) {
                if (this.markNoResponse()) this.updateUI();
            } else if (e.target.closest('#patient-arrived')) {
                if (this.markPatientArrived()) this.updateUI();
            }
        });
    }

    updateUI() {
        // Called today (with a one-tap recall)
        const calledListEl = document.getElementById('called-list');
        document.getElementById('called-count').textContent = this.calledList.length;
        if (this.calledList.length === 0) {
            calledListEl.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-clock-rotate-left" aria-hidden="true"></i>
                    <p>${escapeHtml(t('noCalled'))}</p>
                </div>
            `;
        } else {
            const showNum = showQueueNumber();
            calledListEl.innerHTML = this.calledList.map(patient => {
                const name = escapeHtml(patient.name);
                const calls = patient.callCount || 1;
                return `
                <div class="queue-item${showNum ? '' : ' no-num'}" data-id="${escapeHtml(patient.id)}">
                    ${showNum ? `<div class="queue-number">#${formatTicket(patient.ticket)}</div>` : ''}
                    <div class="queue-info">
                        <div class="patient-name">${name}</div>
                        <div class="queue-meta">
                            <span class="room-tag counter-name"><i class="fas fa-door-open" aria-hidden="true"></i> ${escapeHtml(patient.counter)}</span>
                            <span class="queue-time">${escapeHtml(t('calledAt', { time: patient.lastCalledTime || '' }))}${calls > 1 ? ' &middot; ' + escapeHtml(t('calledTimes', { n: calls })) : ''}</span>
                            ${patient.noResponse ? `<span class="cna-tag" title="${escapeHtml(t('cnaTitle'))}"><i class="fas fa-phone-slash" aria-hidden="true"></i> ${escapeHtml(t('cnaTag'))}</span>` : ''}
                            ${patient.arrived ? `<span class="arrived-tag"><i class="fas fa-check" aria-hidden="true"></i> ${escapeHtml(t('arrivedTag'))}</span>` : ''}
                        </div>
                    </div>
                    <div class="queue-actions">
                        <button class="icon-btn call-btn recall-btn" title="${escapeHtml(t('recallThis'))}" aria-label="${escapeHtml(t('recallThis'))}: ${name}">
                            <i class="fas fa-redo" aria-hidden="true"></i>
                        </button>
                    </div>
                </div>`;
            }).join('');
        }

        // Now serving
        const callingDisplay = document.getElementById('calling-display');
        const callingCard = document.getElementById('currently-calling');
        callingCard.classList.toggle('active', !!this.currentlyCalling);

        const status = document.getElementById('serving-status');
        status.dataset.i18n = this.currentlyCalling ? 'statusCalling' : 'statusIdle';
        status.textContent = t(status.dataset.i18n);

        if (this.currentlyCalling) {
            const p = this.currentlyCalling;
            const callCount = p.callCount || 1;
            // Long names step down in size so they stay on two lines
            const nameLength = [...p.name].length;
            const nameSize = nameLength > 48 ? ' name-xl' : nameLength > 28 ? ' name-lg' : nameLength > 14 ? ' name-md' : '';
            callingDisplay.innerHTML = `
                ${showQueueNumber() ? `<div class="calling-eyebrow">${escapeHtml(t('ticket'))} <strong>#${formatTicket(p.ticket)}</strong></div>` : ''}
                <div class="calling-body">
                    <div class="calling-name${nameSize}" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</div>
                    <div class="calling-room">
                        <i class="fas fa-door-open" aria-hidden="true"></i>
                        <span><span class="sr-only">${escapeHtml(t('goTo'))} </span>${escapeHtml(p.counter)}</span>
                    </div>
                </div>
                <div class="call-info"><i class="far fa-clock" aria-hidden="true"></i>${escapeHtml(callCount > 1 ? t('calledMany', { n: callCount }) : t('calledOnce'))} &middot; ${escapeHtml(t('lastCalled', { time: p.lastCalledTime || t('justNow') }))}</div>
                <div class="calling-controls">
                    <button id="recall-patient" class="btn btn-secondary">
                        <i class="fas fa-redo" aria-hidden="true"></i> ${escapeHtml(t('recall'))}
                    </button>
                    <button id="patient-arrived" class="btn btn-success">
                        <i class="fas fa-check" aria-hidden="true"></i> ${escapeHtml(t('arrived'))}
                    </button>
                    <button id="no-response" class="btn btn-secondary btn-no-response">
                        <i class="fas fa-phone-slash" aria-hidden="true"></i> ${escapeHtml(t('noResponse'))}
                    </button>
                </div>
            `;
        } else {
            callingDisplay.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-user-clock" aria-hidden="true"></i>
                    <p>${escapeHtml(t('noneCalling'))}</p>
                </div>
            `;
        }

        // Statistics
        document.getElementById('total-called').textContent = this.totalCalled;
        document.getElementById('total-recalls').textContent = this.totalRecalls;
    }
}

// ============================================
// SPEECH ENGINE
// ============================================
const YASMIN_OPTION = 'yasmin-local';

class SpeechEngine {
    constructor() {
        this.speechSynthesis = window.speechSynthesis;
        this.voices = [];
        this.selectedVoiceIndex = -1;

        // Saved choices (voice, volume, speech rate)
        this.settings = this.loadSettings();
        this.announceLang = this.settings.announceLang === 'en' ? 'en' : 'ms';
        this.volume = typeof this.settings.volume === 'number' ? this.settings.volume : 1;
        this.rate = typeof this.settings.rate === 'number' ? this.settings.rate : 1;
        // The chime was louder than the voice, so it defaults to 80% (20% lower)
        this.chimeVolume = typeof this.settings.chimeVolume === 'number' ? this.settings.chimeVolume : 0.8;

        // Yasmin (Malay) via the local helper server (server.py)
        this.yasminAvailable = false;
        this.useYasmin = false;
        this.yasminAudio = null;

        this.init();
    }

    loadSettings() {
        try {
            return JSON.parse(localStorage.getItem('clinicVoiceSettings')) || {};
        } catch (e) {
            return {};
        }
    }

    saveSettings() {
        try {
            localStorage.setItem('clinicVoiceSettings', JSON.stringify({
                voice: this.settings.voice,
                voiceEn: this.settings.voiceEn,
                announceLang: this.announceLang,
                volume: this.volume,
                chimeVolume: this.chimeVolume,
                rate: this.rate
            }));
        } catch (e) { /* storage unavailable */ }
    }

    voiceKey(voice) {
        return `${voice.name}|${voice.lang}`;
    }

    init() {
        const el = (id) => document.getElementById(id);
        const volumeEl = el('volume');
        const rateEl = el('rate');
        const chimeEl = el('chime-volume');
        const voiceSelect = el('voice-select');

        // The controls below only exist on the settings page
        if (volumeEl) {
            volumeEl.value = this.volume;
            volumeEl.addEventListener('input', (e) => {
                this.volume = parseFloat(e.target.value);
                this.updateReadouts();
                this.saveSettings();
            });
        }
        if (chimeEl) {
            chimeEl.value = this.chimeVolume;
            chimeEl.addEventListener('input', (e) => {
                this.chimeVolume = parseFloat(e.target.value);
                this.updateReadouts();
                this.saveSettings();
            });
            // Let staff hear the new level once they release the slider
            chimeEl.addEventListener('change', () => this.playChime());
        }
        if (rateEl) {
            rateEl.value = this.rate;
            rateEl.addEventListener('input', (e) => {
                this.rate = parseFloat(e.target.value);
                this.updateReadouts();
                this.saveSettings();
            });
        }
        this.updateReadouts();

        if (el('test-voice')) el('test-voice').addEventListener('click', () => this.testVoice());
        if (el('stop-voice')) el('stop-voice').addEventListener('click', () => this.stopSpeech());

        if (voiceSelect) {
            voiceSelect.addEventListener('change', (e) => {
                this.useYasmin = e.target.value === YASMIN_OPTION;
                const slot = this.announceLang === 'en' ? 'voiceEn' : 'voice';
                if (this.useYasmin) {
                    this.settings[slot] = YASMIN_OPTION;
                } else {
                    const voice = this.voices[parseInt(e.target.value)];
                    if (voice) {
                        this.selectedVoiceIndex = parseInt(e.target.value);
                        this.settings[slot] = this.voiceKey(voice);
                    }
                }
                this.saveSettings();
            });
        }

        const langSelect = el('announce-lang');
        if (langSelect) {
            langSelect.value = this.announceLang;
            langSelect.addEventListener('change', (e) => {
                this.announceLang = e.target.value === 'en' ? 'en' : 'ms';
                this.saveSettings();
                this.loadVoices();
            });
        }

        this.loadVoices();
        this.checkYasmin();

        if (this.speechSynthesis) {
            this.speechSynthesis.onvoiceschanged = () => this.loadVoices();
        }
    }

    updateReadouts() {
        const volumeValue = document.getElementById('volume-value');
        const rateValue = document.getElementById('rate-value');
        const chimeValue = document.getElementById('chime-volume-value');
        if (chimeValue) chimeValue.textContent = `${Math.round(this.chimeVolume * 100)}%`;
        if (volumeValue) volumeValue.textContent = `${Math.round(this.volume * 100)}%`;
        if (rateValue) rateValue.textContent = `${this.rate.toFixed(1)}\u00d7`;
    }

    async checkYasmin() {
        try {
            const res = await fetch('tts/health', { cache: 'no-store' });
            this.yasminAvailable = res.ok;
        } catch (e) {
            this.yasminAvailable = false;
        }
        if (this.yasminAvailable) {
            this.loadVoices();
        }
    }

    updateYasminInstallPrompt(systemHasYasmin, helperYasmin) {
        const prompt = document.getElementById('yasmin-install');
        const status = document.getElementById('yasmin-status');
        const windowsOnly = document.getElementById('yasmin-windows-only');
        const isWindows = /Windows/i.test(navigator.userAgent);

        // Offer the Windows installer when Windows has no Yasmin voice
        if (prompt) prompt.hidden = !isWindows || systemHasYasmin;
        if (windowsOnly) windowsOnly.hidden = isWindows;
        if (status) {
            status.hidden = !(systemHasYasmin || helperYasmin);
            status.textContent = t(systemHasYasmin ? 'yasminInstalled' : 'yasminViaHelper');
        }
    }

    loadVoices() {
        // The list itself only exists on the settings page; the queue page
        // still works out which voice to use from the saved choice.
        const voiceSelect = document.getElementById('voice-select');
        this.voices = this.speechSynthesis ? this.speechSynthesis.getVoices() : [];

        const systemYasminIndex = this.voices.findIndex(v => v.name.includes('Yasmin'));
        const systemHasYasmin = systemYasminIndex !== -1;
        const helperYasmin = this.yasminAvailable && !systemHasYasmin;
        this.updateYasminInstallPrompt(systemHasYasmin, helperYasmin);

        const showMessage = (key, disable) => {
            if (!voiceSelect) return;
            voiceSelect.innerHTML = `<option value="">${escapeHtml(t(key))}</option>`;
            voiceSelect.disabled = disable;
        };

        if (!this.speechSynthesis && !this.yasminAvailable) {
            showMessage('voiceNotSupported', true);
            return;
        }
        if (this.voices.length === 0 && !helperYasmin) {
            showMessage('noVoices', false);
            return;
        }

        const lang = this.announceLang;
        const matches = (v) => v.lang.toLowerCase().replace('_', '-').startsWith(lang);
        const wantsYasmin = lang === 'ms' && helperYasmin;
        const matching = [];
        this.voices.forEach((v, i) => { if (matches(v)) matching.push(i); });

        // No voice speaks this language: list everything and warn
        const mismatch = matching.length === 0 && !wantsYasmin;
        const note = document.getElementById('voice-lang-note');
        if (note) {
            note.hidden = !mismatch;
            note.textContent = mismatch
                ? t('noVoiceForLang', { lang: t(lang === 'en' ? 'langNameEn' : 'langNameMs') })
                : '';
        }
        const listed = mismatch ? this.voices.map((v, i) => i) : matching;

        if (voiceSelect) {
            voiceSelect.innerHTML = '';
            voiceSelect.disabled = false;

            if (wantsYasmin) {
                const option = document.createElement('option');
                option.value = YASMIN_OPTION;
                option.textContent = `\u2605 ${t('yasminOption')} \u2013 ${t('recommended')}`;
                voiceSelect.appendChild(option);
            }
            listed.forEach((i) => {
                const v = this.voices[i];
                const option = document.createElement('option');
                option.value = i;
                option.textContent = `${v.name} (${v.lang})`;
                if (v.name.includes('Yasmin')) option.textContent = `\u2605 ${option.textContent} \u2013 ${t('recommended')}`;
                voiceSelect.appendChild(option);
            });
        }

        // Best browser voice (also the fallback if the helper fails)
        let browserIndex = lang === 'ms' && systemYasminIndex !== -1 ? systemYasminIndex
                         : matching.length > 0 ? matching[0]
                         : (this.voices.length > 0 ? 0 : -1);

        // The voice the user picked last time for this language, if it's still available
        const saved = lang === 'en' ? this.settings.voiceEn : this.settings.voice;
        this.useYasmin = false;
        if (saved === YASMIN_OPTION) {
            if (wantsYasmin) this.useYasmin = true;
        } else if (saved) {
            const savedIndex = this.voices.findIndex(v => this.voiceKey(v) === saved);
            if (savedIndex !== -1) browserIndex = savedIndex;
            else if (wantsYasmin) this.useYasmin = true;
        } else if (wantsYasmin) {
            this.useYasmin = true;
        }

        this.selectedVoiceIndex = browserIndex;
        if (voiceSelect) {
            voiceSelect.value = this.useYasmin ? YASMIN_OPTION : String(browserIndex);
        }
    }

    playChime() {
        try {
            const chime = document.getElementById('chime-sound');
            chime.currentTime = 0;
            chime.volume = this.chimeVolume;
            chime.play().catch(e => {
                console.log('Chime playback failed:', e);
            });
        } catch (e) {
            console.log('Audio not available:', e);
        }
    }

    setSpeaking(on) {
        const card = document.getElementById('currently-calling');
        if (card) card.classList.toggle('speaking', on);
    }

    speak(text) {
        this.stopSpeech();

        if (this.useYasmin && this.yasminAvailable) {
            this.speakYasmin(text);
            return;
        }

        this.speakBrowser(text);
    }

    async speakYasmin(text) {
        try {
            const url = `tts?text=${encodeURIComponent(text)}&rate=${this.rate}`;
            const res = await fetch(url, { cache: 'no-store' });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const blob = await res.blob();

            const audio = new Audio(URL.createObjectURL(blob));
            audio.volume = this.volume;
            audio.onplay = () => this.setSpeaking(true);
            audio.onended = () => {
                this.setSpeaking(false);
                URL.revokeObjectURL(audio.src);
            };
            this.yasminAudio = audio;
            await audio.play();
        } catch (e) {
            console.warn('Yasmin voice failed, using browser voice instead:', e);
            this.speakBrowser(text);
        }
    }

    speakBrowser(text) {
        if (!this.speechSynthesis) {
            console.warn('Speech synthesis not available');
            return;
        }

        if (this.selectedVoiceIndex < 0 || this.selectedVoiceIndex >= this.voices.length) {
            console.error('Invalid voice selection');
            return;
        }

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.voice = this.voices[this.selectedVoiceIndex];
        utterance.volume = this.volume;
        utterance.rate = this.rate;
        utterance.pitch = 1;

        utterance.onstart = () => this.setSpeaking(true);
        utterance.onend = () => this.setSpeaking(false);
        utterance.onerror = (event) => {
            console.error('Speech synthesis error:', event);
            this.setSpeaking(false);
        };

        this.speechSynthesis.speak(utterance);
    }

    stopSpeech() {
        if (this.speechSynthesis && this.speechSynthesis.speaking) {
            this.speechSynthesis.cancel();
        }
        if (this.yasminAudio) {
            this.yasminAudio.pause();
            this.yasminAudio = null;
        }
        this.setSpeaking(false);
    }

    callPatient(patientName, counterName, isRecall = false, ticket = null) {
        this.playChime();

        setTimeout(() => {
            if (!this.speechSynthesis && !this.yasminAvailable) {
                console.warn('Voice announcement skipped - speech not supported');
                return;
            }

            // Capitals are for the screen only: some voices spell out ALL-CAPS words
            const who = (ticket && callByNumber())
                ? spokenTicket(ticket, this.announceLang)
                : patientName.toLocaleLowerCase();
            const where = counterName.toLocaleLowerCase();
            if (this.announceLang === 'en') {
                this.speak(isRecall
                    ? `${who}, this is your second call. Please proceed to ${where}.`
                    : `${who}, please proceed to ${where}.`);
            } else {
                this.speak(isRecall
                    ? `${who}, untuk kali kedua, sila hadir ke ${where}.`
                    : `${who}, sila hadir ke ${where}.`);
            }
        }, 500);
    }

    testVoice() {
        this.playChime();
        setTimeout(() => {
            if (!this.speechSynthesis && !this.yasminAvailable) {
                alert(t('voiceUnsupported'));
                return;
            }
            this.speak(this.announceLang === 'en'
                ? 'This is a voice test. One, two, three.'
                : 'Ini adalah percubaan suara. Cubaan satu, dua, tiga.');
        }, 500);
    }
}

// ============================================
// APPLICATION INITIALIZATION
// ============================================
const isSettingsPage = document.body.dataset.page === 'settings';
const queueManager = isSettingsPage ? null : new QueueManager();
const speechEngine = new SpeechEngine();

// Optional display settings, both off unless switched on in Settings
function readDisplaySettings() {
    try {
        return JSON.parse(localStorage.getItem('clinicDisplaySettings')) || {};
    } catch (e) {
        return {};
    }
}

function writeDisplaySettings(patch) {
    try {
        localStorage.setItem('clinicDisplaySettings', JSON.stringify({ ...readDisplaySettings(), ...patch }));
    } catch (e) { /* storage unavailable */ }
}

function showQueueNumber() {
    return !!readDisplaySettings().showQueueNumber;
}

// Queue numbers are four digits (0001, 1001); longer numbers just grow
function formatTicket(n) {
    return String(n).padStart(4, '0');
}

// Digit by digit, in the announcement language: 0001 -> "zero zero zero one" / "kosong kosong kosong satu"
const SPOKEN_DIGITS = {
    en: ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'],
    ms: ['kosong', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'lapan', 'sembilan']
};
function spokenTicket(n, lang) {
    const words = SPOKEN_DIGITS[lang] || SPOKEN_DIGITS.ms;
    return [...formatTicket(n)].map(d => words[+d]).join(' ');
}

// Announce the queue number instead of the name (only when numbers are shown)
function callByNumber() {
    const d = readDisplaySettings();
    return !!d.showQueueNumber && !!d.callByNumber;
}

document.addEventListener('DOMContentLoaded', () => {
    applyTheme();
    applyLanguage();
    checkBrowserCompatibility();
    speechEngine.loadVoices(); // rebuild voice list text in the chosen language

    if (isSettingsPage) {
        initSettingsPage();
    } else {
        initQueuePage();
    }

    // Service worker (relative path so it also works on GitHub Pages)
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('sw.js').catch(error => {
                console.log('ServiceWorker registration failed:', error);
            });
        });
    }
});

function initSettingsPage() {
    // Language and theme are changed from the gear menu on the queue page.
    const numberToggle = document.getElementById('queue-number-toggle');
    const byNumberToggle = document.getElementById('call-by-number-toggle');
    if (!numberToggle || !byNumberToggle) return;
    const sync = () => {
        numberToggle.setAttribute('aria-checked', String(showQueueNumber()));
        byNumberToggle.setAttribute('aria-checked', String(callByNumber()));
        byNumberToggle.disabled = !showQueueNumber();
    };
    sync();
    numberToggle.addEventListener('click', () => {
        writeDisplaySettings({ showQueueNumber: !showQueueNumber() });
        sync();
    });
    byNumberToggle.addEventListener('click', () => {
        writeDisplaySettings({ callByNumber: !callByNumber() });
        sync();
    });
}

function initClock() {
    const timeEl = document.getElementById('clock-time');
    const dateEl = document.getElementById('clock-date');
    const tick = () => {
        const locale = currentLang === 'ms' ? 'ms-MY' : 'en-GB';
        const now = new Date();
        timeEl.textContent = now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
        dateEl.textContent = now.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
    };
    tick();
    setInterval(tick, 10000);
}

function initQuickMenu() {
    const wrap = document.getElementById('quick-menu');
    const toggle = document.getElementById('menu-toggle');
    const panel = document.getElementById('menu-panel');
    const darkSwitch = document.getElementById('menu-dark');
    const langButtons = panel.querySelectorAll('[data-lang]');

    const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';
    const sync = () => {
        darkSwitch.setAttribute('aria-checked', String(isDark()));
        langButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === currentLang)));
    };
    const open = () => { sync(); panel.hidden = false; toggle.setAttribute('aria-expanded', 'true'); };
    const close = (returnFocus) => {
        panel.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        if (returnFocus) toggle.focus();
    };

    toggle.addEventListener('click', () => { panel.hidden ? open() : close(false); });

    darkSwitch.addEventListener('click', () => {
        try { localStorage.setItem(THEME_KEY, isDark() ? 'light' : 'dark'); } catch (e) { /* ignore */ }
        applyTheme();
        sync();
    });

    langButtons.forEach(b => b.addEventListener('click', () => {
        currentLang = b.dataset.lang === 'ms' ? 'ms' : 'en';
        try { localStorage.setItem('clinicLanguage', currentLang); } catch (e) { /* ignore */ }
        applyLanguage();
        queueManager.updateUI();
        speechEngine.loadVoices();
        sync();
    }));

    document.addEventListener('click', (e) => { if (!panel.hidden && !wrap.contains(e.target)) close(false); });
    wrap.addEventListener('focusout', (e) => { if (!panel.hidden && e.relatedTarget && !wrap.contains(e.relatedTarget)) close(false); });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !panel.hidden) { e.stopPropagation(); close(true); }
    });
}

function initQueuePage() {
    initClock();
    initQuickMenu();
    queueManager.bindEvents();
    queueManager.updateUI();

    const nameInput = document.getElementById('patient-name');
    const counterInput = document.getElementById('counter-name');

    // Clear the red "missing" highlight as soon as the user types
    [nameInput, counterInput].forEach(input => {
        input.addEventListener('input', () => {
            // Type in capitals, keeping the cursor where it was
            const upper = input.value.toLocaleUpperCase();
            if (upper !== input.value) {
                const pos = input.selectionStart;
                input.value = upper;
                input.setSelectionRange(pos, pos);
            }
            input.classList.remove('input-error');
            input.removeAttribute('aria-invalid');
        });
    });

    document.getElementById('add-patient').addEventListener('click', () => {
        const patient = queueManager.addPatient(nameInput.value, counterInput.value);
        if (patient) {
            speechEngine.callPatient(patient.name, patient.counter, false, patient.ticket);
            nameInput.value = '';
            counterInput.value = '';
            nameInput.focus();
            queueManager.updateUI();
        }
    });

    // Enter key support
    nameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') counterInput.focus();
    });

    counterInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') document.getElementById('add-patient').click();
    });
}
