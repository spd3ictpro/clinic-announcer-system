// ============================================
// SHARED QUEUE LINK (installer build, several PCs)
// Keeps this page in step with the queue on the host PC. On its own, or in the
// offline install, SHARED is false and nothing here runs.
// ============================================
const SHARED = !!(window.CLINIC_CONFIG && window.CLINIC_CONFIG.shared);
// Only the host PC changes settings and makes sound. The server refuses the others.
const IS_HOST = !SHARED || !!window.CLINIC_CONFIG.host;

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
        // A host PC that was switched off doesn't close the connection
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

    // The host PC was updated while this page was open
    outdated() {
        return !!this.state && this.app !== undefined && this.state.app !== this.app;
    },

    // Answers and live updates can arrive out of order: keep the newest
    accept(state, always = false) {
        const newer = !this.state || this.state.boot !== state.boot || state.version > this.state.version;
        if (newer) {
            if (!this.state) this.app = state.app;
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

// ============================================
// LANGUAGE (UI text). Spoken announcements are always Malay.
// ============================================
const I18N = {
    en: {
        appTitle: 'Clinic Calling System - Patient Queue and Voice Calls',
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
        animations: 'Animations',
        settingsTitle: 'Settings - Clinic Calling System',
        backToQueue: 'Back to queue',
        yasminSection: 'More Malay voices (Yasmin & Osman)',
        recommended: 'Recommended',
        yasminInstalled: 'The Yasmin voice is installed and ready to use.',
        yasminViaHelper: 'Yasmin and Osman are ready to use. Choose them under Voice.',
        yasminWindowsOnly: 'The Yasmin installer is for Windows computers only.',
        addPatient: 'Call patient',
        patientName: 'Patient name *',
        patientNamePh: 'Enter patient name',
        counter: 'Room / Counter *',
        counterPh: 'e.g. {room}',
        callButton: 'Call',
        privacy: 'Privacy policy',
        terms: 'Terms of use',
        nameLetters: 'The name needs at least one letter',
        staffNeedName: 'Please enter your name',
        staffNeedCounter: 'Please choose your counter',
        roomNeedName: 'Type a room name first',
        addToQueue: 'Add & Call',
        noWaiting: 'No patients waiting',
        calledToday: 'Previous calls',
        goTo: 'Go to',
        ticket: 'Queue No.',
        announceLang: 'Announcement language',
        announceMs: 'Malay (Bahasa Melayu)',
        announceEn: 'English',
        noVoiceForLang: 'No {lang} voice is installed on this computer, so another voice is used and may sound wrong.',
        langNameMs: 'Malay',
        langNameEn: 'English',
        installSection: 'Installer build for Windows',
        installIntro: 'For the clinic: works without internet, for one PC or several.',
        installOpen: 'Get it',
        offlineVoiceSection: 'Malay voice for patient names',
        offlineVoiceFound: 'Malay voice found: {name}.',
        offlineVoiceMissing: 'No Malay voice is installed on this computer yet.',
        offlineVoiceHow: 'To add one: Windows Settings \u2192 Time & language \u2192 Language & region \u2192 add Malay and tick Text-to-speech. This needs internet once; after that it works offline. Then close and reopen this app.',
        usingIndonesianVoice: 'No Malay voice is installed, so an Indonesian voice is used. It is a close match for Malay.',
        onlineTag: 'online',
        displaySettings: 'Display',
        dataSettings: 'Stored data',
        resetData: 'Reset patient data',
        resetDataHint: 'Clears today\'s patients and counts on this PC. Settings and the call log are kept.',
        resetDataButton: 'Reset',
        resetConfirm: 'Reset today\'s patient data in this browser? This cannot be undone.',
        resetDone: 'Patient data has been cleared.',
        callMode: 'How to call patients',
        modeName: 'Name only',
        modeNameHint: 'Staff type the name and the voice says it. Uses an online voice or one installed in Windows.',
        modeNumber: 'Number only',
        modeNumberHint: 'Staff type a number. Names are never shown or spoken, and the recorded voice needs no internet.',
        modeMix: 'Mix',
        modeMixHint: 'Staff type both. The voice says the number, then the name.',
        showQueueNumber: 'Show queue number',
        showQueueNumberHint: 'Shown on screen with the name, not spoken.',
        nowCallingPlain: 'Calling {name}',
        useRoom: 'Use rooms or counters',
        rooms: 'Room list',
        roomsHint: 'Staff choose from this list. If it is empty, they type the room.',
        roomNamePh: 'e.g. {otherRoom}',
        roomOther: 'Other (type a name)',
        roomNumber: 'Room number (optional)',
        roomNumberPh: 'No.',
        roomName: 'Room name',
        addRoom: 'Add',
        removeRoom: 'Remove {room}',
        roomExists: '{room} is already in the list',
        roomOtherVoice: 'Other voice',
        chooseRoom: 'Choose\u2026',
        cooldown: 'Wait between calls (seconds)',
        cooldownHint: 'Before the next call or recall. 0 to 60, 0 = off.',
        useRoomHint: 'Tells patients where to go, on screen and by voice.',
        openDisplay: 'Open patient display',
        displayBlocked: 'The browser blocked the patient display. Allow pop-ups for this page and try again.',
        noCalled: 'No patients called yet',
        recallThis: 'Recall',
        arrivedTag: 'Arrived',
        noResponse: 'No response',
        cnaTag: 'No response',
        cnaTitle: 'Called, no answer',
        markedCna: '{name}: no response (called {n} times)',
        calledAt: 'Last called {time}',
        calledTimes: 'Called {n}×',
        callNext: 'Call next',
        clearAll: 'Clear all',
        currentlyCalling: 'Currently calling',
        noneCalling: 'Call a patient to begin',
        voiceSettings: 'Voice settings',
        selectVoice: 'Voice',
        loadingVoices: 'Loading voices...',
        testVoice: 'Test voice',
        stop: 'Stop',
        volume: 'Voice volume',
        chimeVolume: 'Chime volume',
        speechRate: 'Speech rate',
        yasminOption: 'Microsoft Yasmin (Natural) - Malay (ms-MY), female',
        osmanOption: 'Microsoft Osman (Natural) - Malay (ms-MY), male',
        recordedOption: 'Yasmin (recorded) - Malay, female, works offline',
        recordedOptionEn: 'Emma (recorded) - English, female, works offline',
        recordedNote: 'Says numbers and common rooms. Names and other rooms use: {voice}.',
        recordedNoteNoVoice: 'Says numbers and common rooms. Names and other rooms are not spoken, because this computer has no other voice.',
        yasminButton: 'Install Malay voices (Windows)',
        yasminStep1: 'Download the file below and open it. If Windows says it "protected your PC", click <em>More info</em> &rarr; <em>Run anyway</em>.',
        yasminStep2: 'In the window that opens, click <em>Install</em> for both 32-bit and 64-bit, and allow the administrator prompt.',
        yasminStep3: 'Close and reopen your browser. Yasmin will be selected automatically (Osman can be chosen from the voice list).',
        yasminNote: "This uses NaturalVoiceSAPIAdapter, a free, unofficial add-on that makes Microsoft Edge's online voices available to Windows. The voices need internet access, and the add-on may stop working after a Windows update.",
        statCalled: 'Called today',
        showAll: 'Show all ({n})',
        showFewer: 'Show fewer',
        padClear: 'Clear',
        padDelete: 'Delete',
        statWaiting: 'Waiting now',
        statPatients: 'Patients today',
        statRecalls: 'Recalls today',
        callNow: 'Call now',
        remove: 'Remove',
        addedAt: 'Added {time}',
        calledOnce: 'Called 1 time',
        calledMany: 'Called {n} times',
        lastCalled: 'Last called: {time}',
        justNow: 'Just now',
        recall: 'Recall patient',
        arrived: 'Patient arrived',
        needBoth: 'Please enter both patient name and room or counter',
        queueNumber: 'Queue No. *',
        queueNumberPh: '0001',
        needName: 'Please enter the patient name',
        needRoom: 'Please enter the room or counter',
        needFields: 'Please fill in the highlighted fields',
        needNumber: 'Please enter a queue number (1–9999)',
        callNext: 'Call next: {n}',
        fillNext: 'Next number: {n}',
        calledBefore: 'Called before: {info}',
        nowCalling: 'Calling {name} (#{ticket})',
        noneWaitingToast: 'No patients in waiting list',
        noCurrent: 'No patient is currently being called',
        recalling: 'Recalling {name} (Call #{n})',
        waitToCall: 'Please wait {n}s before the next call',
        changeRoom: 'Change',
        changeRoomTitle: 'Change the room (F9). It is kept and skipped until then.',
        waitForVoice: 'Please wait until the announcement finishes',
        markedArrived: 'Marked {name} as arrived (called {n} times)',
        removed: 'Removed {name} from queue',
        undo: 'Undo',
        restored: 'Restored {name} to queue',
        cleared: 'Waiting list cleared',
        confirmClear: 'Clear all patients from waiting list?',
        compatTitle: 'Browser compatibility notice:',
        noSpeech: 'Your browser does not support voice announcements. The app will work without voice features.',
        noStorage: 'Your browser does not support saving data. Queue data will not persist.',
        voiceUnsupported: 'Voice synthesis is not supported in your browser.',
        tabCalling: 'Calling',
        tabVoice: 'Voice',
        tabStaff: 'Staff PCs',
        tabSystem: 'System',
        autoSaved: 'Changes are saved automatically.',
        copyAddress: 'Copy',
        copiedAddress: 'Copied',
        updateTitle: 'Version',
        updateChecking: 'Version {v}. Checking for a newer one…',
        updateLatest: 'Version {v}. This is the latest version.',
        updateFailed: 'Version {v}. Could not check for a newer one. This needs internet.',
        updateAvailable: 'Version {n} is available. This is version {v}.',
        updateHow: 'Download it, then double-click the file and choose the same option as before. Patient data and settings are kept. Do this when the clinic is closed.',
        updateHowShared: 'Download and run it on the host PC only, and choose “Several PCs”. Patient data and settings are kept. Calling stops for a moment, so do this when the clinic is closed.',
        updateDownload: 'Download',
        // Shared queue
        staffName: 'Your name',
        staffNameHint: 'Other staff see who called a patient. Patients do not see it.',
        staffNamePh: 'e.g. Aina',
        staffSave: 'Start',
        staffChange: 'Change name or counter',
        staffCounter: 'Your counter',
        staffCounterHint: 'Patients you call are sent here. This PC remembers it.',
        staffCounterChoose: 'Choose your counter',
        staffCounterNone: 'No fixed counter (choose for each call)',
        staffCounterPh: 'e.g. {counter}. Empty = type it for each call',
        staffInUse: 'This name is in use on another PC. Choose a different one.',
        notConnected: 'Not connected to the host PC. Calls cannot be made until it is back.',
        noSpeaker: 'No speaker. Open the patient display on the host PC and turn on its sound.',
        hostOnly: 'Settings can only be changed on the host PC.',
        staffSettings: 'Open Settings instead',
        servedConfirm: '{n} is with {staff} now. Press Enter or Call again to call anyway.',
        clinicName: 'Clinic name',
        clinicNameHint: 'Shown at the top of the patient display.',
        clinicNamePh: 'e.g. Klinik Sejahtera',
        servedBy: 'With {staff}',
        servedByToast: '{staff} is still serving this patient',
        calledBy: 'By {staff}',
        stillAnnouncing: 'This patient is still waiting to be announced',
        notYours: 'This patient is no longer with you',
        requestFailed: 'That did not work. Please try again.',
        announceWaiting: 'Waiting to announce',
        announceWaitingBehind: 'Waiting to announce ({n} before this)',
        announcePlaying: 'Announcing now',
        announceDone: 'Announced',
        announceMissed: 'Not announced. Recall the patient.',
        sharedTitle: 'Shared queue',
        sharedIntro: 'These settings apply to every staff PC and can only be changed here.',
        sharedAddress: 'Open this address in Chrome on the other staff PCs:',
        sharedNoAddress: 'This PC is not on a network, so other PCs cannot connect.',
        cooldownHintShared: 'From the start of one announcement to the next. 0 to 60.',
        resetDataHintShared: 'Clears today\'s patients and counts for every staff PC. Settings and the call log are kept.',
        resetConfirmShared: 'Clear all patient data for every staff PC?',
        tabLog: 'Call log',
        logHint: 'What happened in the last 90 days. Older entries are deleted automatically.',
        logDay: 'Day',
        logSearch: 'Find a number, name, room or staff',
        logTime: 'Time',
        logEvent: 'What happened',
        logPatient: 'Patient',
        logRoom: 'Room',
        logStaff: 'Staff',
        logEmpty: 'Nothing here yet. Calls will appear from now on.',
        logNoMatch: 'No match on this day.',
        logFailed: 'The call log could not be opened.',
        logClear: 'Delete call log',
        logClearHint: 'Deletes all 90 days, including any names.',
        logClearButton: 'Delete',
        logClearConfirm: 'Delete the whole call log? This cannot be undone.',
        logCall: 'Called',
        logRecall: 'Recalled',
        logAnnounced: 'Announced',
        logMissed: 'Not announced (display was off)',
        logArrived: 'Arrived',
        logCna: 'No response',
        logReset: 'Patient data reset'
    },
    ms: {
        appTitle: 'Sistem Panggilan Klinik - Giliran Pesakit dan Panggilan Suara',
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
        animations: 'Animasi',
        settingsTitle: 'Tetapan - Sistem Panggilan Klinik',
        backToQueue: 'Kembali ke giliran',
        yasminSection: 'Lagi suara Melayu (Yasmin & Osman)',
        recommended: 'Disyorkan',
        yasminInstalled: 'Suara Yasmin telah dipasang dan sedia digunakan.',
        yasminViaHelper: 'Yasmin dan Osman sedia digunakan. Pilih di bahagian Suara.',
        yasminWindowsOnly: 'Pemasang Yasmin hanya untuk komputer Windows.',
        addPatient: 'Panggil pesakit',
        patientName: 'Nama pesakit *',
        patientNamePh: 'Masukkan nama pesakit',
        counter: 'Bilik / Kaunter *',
        counterPh: 'cth. {room}',
        callButton: 'Panggil',
        privacy: 'Dasar privasi',
        terms: 'Terma penggunaan',
        nameLetters: 'Nama perlu ada sekurang-kurangnya satu huruf',
        staffNeedName: 'Sila masukkan nama anda',
        staffNeedCounter: 'Sila pilih kaunter anda',
        roomNeedName: 'Taip nama bilik dahulu',
        addToQueue: 'Tambah & Panggil',
        noWaiting: 'Tiada pesakit menunggu',
        calledToday: 'Panggilan terdahulu',
        goTo: 'Sila ke',
        ticket: 'No. Giliran',
        announceLang: 'Bahasa pengumuman',
        announceMs: 'Bahasa Melayu',
        announceEn: 'English',
        noVoiceForLang: 'Tiada suara {lang} dipasang pada komputer ini, jadi suara lain digunakan dan mungkin kedengaran tidak betul.',
        langNameMs: 'Melayu',
        langNameEn: 'English',
        installSection: 'Versi pemasang untuk Windows',
        installIntro: 'Untuk klinik: berfungsi tanpa internet, untuk satu PC atau beberapa PC.',
        installOpen: 'Dapatkan',
        offlineVoiceSection: 'Suara Melayu untuk nama pesakit',
        offlineVoiceFound: 'Suara Melayu ditemui: {name}.',
        offlineVoiceMissing: 'Belum ada suara Melayu dipasang pada komputer ini.',
        offlineVoiceHow: 'Untuk menambah: Tetapan Windows \u2192 Masa & bahasa \u2192 Bahasa & wilayah \u2192 tambah Bahasa Melayu dan tandakan Text-to-speech. Ini memerlukan internet sekali; selepas itu ia berfungsi tanpa internet. Kemudian tutup dan buka semula aplikasi ini.',
        usingIndonesianVoice: 'Tiada suara Melayu dipasang, jadi suara Indonesia digunakan. Ia hampir sama dengan Bahasa Melayu.',
        onlineTag: 'dalam talian',
        displaySettings: 'Paparan',
        dataSettings: 'Data disimpan',
        resetData: 'Set semula data pesakit',
        resetDataHint: 'Memadam pesakit dan kiraan hari ini pada PC ini. Tetapan dan log panggilan dikekalkan.',
        resetDataButton: 'Set semula',
        resetConfirm: 'Set semula data pesakit hari ini dalam pelayar ini? Tindakan ini tidak boleh dibatalkan.',
        resetDone: 'Data pesakit telah dipadam.',
        callMode: 'Cara memanggil pesakit',
        modeName: 'Nama sahaja',
        modeNameHint: 'Kakitangan menaip nama dan suara menyebutnya. Menggunakan suara dalam talian atau yang dipasang dalam Windows.',
        modeNumber: 'Nombor sahaja',
        modeNumberHint: 'Kakitangan menaip nombor. Nama tidak dipaparkan atau disebut, dan suara rakaman tidak perlu internet.',
        modeMix: 'Gabungan',
        modeMixHint: 'Kakitangan menaip kedua-duanya. Suara menyebut nombor, kemudian nama.',
        showQueueNumber: 'Papar nombor giliran',
        showQueueNumberHint: 'Dipaparkan bersama nama pada skrin, tidak disebut.',
        nowCallingPlain: 'Memanggil {name}',
        useRoom: 'Guna bilik atau kaunter',
        rooms: 'Senarai bilik',
        roomsHint: 'Kakitangan memilih daripada senarai ini. Jika kosong, mereka menaip bilik.',
        roomNamePh: 'cth. {otherRoom}',
        roomOther: 'Lain-lain (taip nama)',
        roomNumber: 'Nombor bilik (pilihan)',
        roomNumberPh: 'No.',
        roomName: 'Nama bilik',
        addRoom: 'Tambah',
        removeRoom: 'Buang {room}',
        roomExists: '{room} sudah ada dalam senarai',
        roomOtherVoice: 'Suara lain',
        chooseRoom: 'Pilih\u2026',
        cooldown: 'Tempoh menunggu antara panggilan (saat)',
        cooldownHint: 'Sebelum panggilan atau panggilan semula seterusnya. 0 hingga 60, 0 = tutup.',
        useRoomHint: 'Memberitahu pesakit ke mana perlu pergi, pada skrin dan melalui suara.',
        openDisplay: 'Buka paparan pesakit',
        displayBlocked: 'Pelayar menyekat paparan pesakit. Benarkan tetingkap timbul untuk halaman ini dan cuba lagi.',
        noCalled: 'Belum ada pesakit dipanggil',
        recallThis: 'Panggil semula',
        arrivedTag: 'Telah tiba',
        noResponse: 'Tiada respons',
        cnaTag: 'Tiada respons',
        cnaTitle: 'Dipanggil, tiada jawapan',
        markedCna: '{name}: tiada respons (dipanggil {n} kali)',
        calledAt: 'Dipanggil {time}',
        calledTimes: 'Dipanggil {n}×',
        callNext: 'Panggil seterusnya',
        clearAll: 'Kosongkan semua',
        currentlyCalling: 'Sedang dipanggil',
        noneCalling: 'Panggil pesakit untuk bermula',
        voiceSettings: 'Tetapan suara',
        selectVoice: 'Suara',
        loadingVoices: 'Memuatkan suara...',
        testVoice: 'Uji suara',
        stop: 'Henti',
        volume: 'Kelantangan suara',
        chimeVolume: 'Kelantangan loceng',
        speechRate: 'Kelajuan suara',
        yasminOption: 'Microsoft Yasmin (Natural) - Melayu (ms-MY), wanita',
        osmanOption: 'Microsoft Osman (Natural) - Melayu (ms-MY), lelaki',
        recordedOption: 'Yasmin (rakaman) - Melayu, wanita, tanpa internet',
        recordedOptionEn: 'Emma (rakaman) - English, wanita, tanpa internet',
        recordedNote: 'Menyebut nombor dan bilik biasa. Nama dan bilik lain menggunakan: {voice}.',
        recordedNoteNoVoice: 'Menyebut nombor dan bilik biasa. Nama dan bilik lain tidak disebut kerana komputer ini tiada suara lain.',
        yasminButton: 'Pasang suara Melayu (Windows)',
        yasminStep1: 'Muat turun fail di bawah dan buka. Jika Windows memaparkan "protected your PC", klik <em>More info</em> &rarr; <em>Run anyway</em>.',
        yasminStep2: 'Dalam tetingkap yang terbuka, klik <em>Install</em> untuk kedua-dua 32-bit dan 64-bit, dan benarkan permintaan pentadbir.',
        yasminStep3: 'Tutup dan buka semula pelayar anda. Yasmin akan dipilih secara automatik.',
        yasminNote: 'Ini menggunakan NaturalVoiceSAPIAdapter, alat tambahan percuma yang tidak rasmi untuk menjadikan suara dalam talian Microsoft Edge tersedia kepada Windows. Suara-suara ini memerlukan akses internet, dan alat ini mungkin berhenti berfungsi selepas kemas kini Windows.',
        statCalled: 'Dipanggil hari ini',
        showAll: 'Tunjuk semua ({n})',
        showFewer: 'Tunjuk sedikit',
        padClear: 'Kosongkan',
        padDelete: 'Padam',
        statWaiting: 'Sedang menunggu',
        statPatients: 'Pesakit hari ini',
        statRecalls: 'Panggilan semula hari ini',
        callNow: 'Panggil sekarang',
        remove: 'Buang',
        addedAt: 'Ditambah {time}',
        calledOnce: 'Dipanggil 1 kali',
        calledMany: 'Dipanggil {n} kali',
        lastCalled: 'Panggilan terakhir: {time}',
        justNow: 'Sebentar tadi',
        recall: 'Panggil semula',
        arrived: 'Pesakit telah tiba',
        needBoth: 'Sila masukkan nama pesakit dan bilik atau kaunter',
        queueNumber: 'No. Giliran *',
        queueNumberPh: '0001',
        needName: 'Sila masukkan nama pesakit',
        needRoom: 'Sila masukkan bilik atau kaunter',
        needFields: 'Sila isi ruangan yang ditandakan',
        needNumber: 'Sila masukkan nombor giliran (1–9999)',
        callNext: 'Panggil seterusnya: {n}',
        fillNext: 'Nombor seterusnya: {n}',
        calledBefore: 'Pernah dipanggil: {info}',
        nowCalling: 'Memanggil {name} (#{ticket})',
        noneWaitingToast: 'Tiada pesakit dalam senarai menunggu',
        noCurrent: 'Tiada pesakit sedang dipanggil',
        recalling: 'Memanggil semula {name} (Panggilan #{n})',
        waitToCall: 'Sila tunggu {n}s sebelum panggilan seterusnya',
        changeRoom: 'Tukar',
        changeRoomTitle: 'Tukar bilik (F9). Bilik ini dikekalkan dan dilangkau sehingga ditukar.',
        waitForVoice: 'Sila tunggu sehingga pengumuman selesai',
        markedArrived: '{name} ditandakan telah tiba (dipanggil {n} kali)',
        removed: '{name} dibuang daripada giliran',
        undo: 'Buat asal',
        restored: '{name} dipulihkan ke giliran',
        cleared: 'Senarai menunggu dikosongkan',
        confirmClear: 'Kosongkan semua pesakit daripada senarai menunggu?',
        compatTitle: 'Notis keserasian pelayar:',
        noSpeech: 'Pelayar anda tidak menyokong pengumuman suara. Aplikasi masih berfungsi tanpa suara.',
        noStorage: 'Pelayar anda tidak menyokong penyimpanan data. Data giliran tidak akan disimpan.',
        voiceUnsupported: 'Sintesis suara tidak disokong dalam pelayar anda.',
        tabCalling: 'Panggilan',
        tabVoice: 'Suara',
        tabStaff: 'PC kakitangan',
        tabSystem: 'Sistem',
        autoSaved: 'Perubahan disimpan secara automatik.',
        copyAddress: 'Salin',
        copiedAddress: 'Disalin',
        updateTitle: 'Versi',
        updateChecking: 'Versi {v}. Menyemak versi baharu…',
        updateLatest: 'Versi {v}. Ini versi terkini.',
        updateFailed: 'Versi {v}. Tidak dapat menyemak versi baharu. Ini memerlukan internet.',
        updateAvailable: 'Versi {n} sudah ada. Ini versi {v}.',
        updateHow: 'Muat turun, kemudian klik dua kali fail itu dan pilih pilihan yang sama seperti dahulu. Data pesakit dan tetapan dikekalkan. Lakukan semasa klinik tutup.',
        updateHowShared: 'Muat turun dan jalankan pada PC utama sahaja, dan pilih “Several PCs”. Data pesakit dan tetapan dikekalkan. Panggilan terhenti seketika, jadi lakukan semasa klinik tutup.',
        updateDownload: 'Muat turun',
        // Shared queue
        staffName: 'Nama anda',
        staffNameHint: 'Kakitangan lain melihat siapa yang memanggil pesakit. Pesakit tidak melihatnya.',
        staffNamePh: 'cth. Aina',
        staffSave: 'Mula',
        staffChange: 'Tukar nama atau kaunter',
        staffCounter: 'Kaunter anda',
        staffCounterHint: 'Pesakit yang anda panggil akan ke sini. PC ini mengingatinya.',
        staffCounterChoose: 'Pilih kaunter anda',
        staffCounterNone: 'Tiada kaunter tetap (pilih setiap panggilan)',
        staffCounterPh: 'cth. {counter}. Kosong = taip setiap panggilan',
        staffInUse: 'Nama ini sedang digunakan pada PC lain. Pilih nama lain.',
        notConnected: 'Tiada sambungan ke PC utama. Panggilan tidak boleh dibuat sehingga ia pulih.',
        noSpeaker: 'Tiada pembesar suara. Buka paparan pesakit pada PC utama dan hidupkan bunyinya.',
        hostOnly: 'Tetapan hanya boleh diubah pada PC utama.',
        staffSettings: 'Buka Tetapan sahaja',
        servedConfirm: '{n} sedang bersama {staff}. Tekan Enter atau Panggil sekali lagi untuk tetap memanggil.',
        clinicName: 'Nama klinik',
        clinicNameHint: 'Dipaparkan di bahagian atas paparan pesakit.',
        clinicNamePh: 'cth. Klinik Sejahtera',
        servedBy: 'Bersama {staff}',
        servedByToast: '{staff} masih melayan pesakit ini',
        calledBy: 'Oleh {staff}',
        stillAnnouncing: 'Pesakit ini masih menunggu untuk diumumkan',
        notYours: 'Pesakit ini tidak lagi bersama anda',
        requestFailed: 'Tidak berjaya. Sila cuba lagi.',
        announceWaiting: 'Menunggu untuk diumumkan',
        announceWaitingBehind: 'Menunggu untuk diumumkan ({n} sebelum ini)',
        announcePlaying: 'Sedang diumumkan',
        announceDone: 'Sudah diumumkan',
        announceMissed: 'Tidak diumumkan. Panggil semula pesakit.',
        sharedTitle: 'Giliran dikongsi',
        sharedIntro: 'Tetapan ini digunakan untuk semua PC kakitangan dan hanya boleh diubah di sini.',
        sharedAddress: 'Buka alamat ini dalam Chrome pada PC kakitangan lain:',
        sharedNoAddress: 'PC ini tiada rangkaian, jadi PC lain tidak boleh bersambung.',
        cooldownHintShared: 'Dari permulaan satu pengumuman ke pengumuman seterusnya. 0 hingga 60.',
        resetDataHintShared: 'Memadam pesakit dan kiraan hari ini untuk semua PC kakitangan. Tetapan dan log panggilan dikekalkan.',
        resetConfirmShared: 'Padam semua data pesakit untuk semua PC kakitangan?',
        tabLog: 'Log panggilan',
        logHint: 'Apa yang berlaku dalam 90 hari lepas. Rekod lebih lama dipadam secara automatik.',
        logDay: 'Hari',
        logSearch: 'Cari nombor, nama, bilik atau kakitangan',
        logTime: 'Masa',
        logEvent: 'Apa yang berlaku',
        logPatient: 'Pesakit',
        logRoom: 'Bilik',
        logStaff: 'Kakitangan',
        logEmpty: 'Belum ada rekod. Panggilan akan direkodkan mulai sekarang.',
        logNoMatch: 'Tiada padanan pada hari tersebut.',
        logFailed: 'Log panggilan tidak dapat dibuka.',
        logClear: 'Padam log panggilan',
        logClearHint: 'Memadam semua 90 hari, termasuk nama jika ada.',
        logClearButton: 'Padam',
        logClearConfirm: 'Padam keseluruhan log panggilan? Tindakan ini tidak boleh dibatalkan.',
        logCall: 'Dipanggil',
        logRecall: 'Dipanggil semula',
        logAnnounced: 'Diumumkan',
        logMissed: 'Tidak diumumkan (paparan tidak aktif)',
        logArrived: 'Telah tiba',
        logCna: 'Tiada respons',
        logReset: 'Data pesakit diset semula'
    }
};

// The Windows offline installer sets CLINIC_CONFIG.offline (see config.js)
const OFFLINE_BUILD = !!(window.CLINIC_CONFIG && window.CLINIC_CONFIG.offline);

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

// The language patients hear. Rooms and examples of rooms follow it, not the
// language of the buttons. Read each time: the host PC can change it.
function announceLanguage() {
    try {
        return JSON.parse(localStorage.getItem('clinicVoiceSettings')).announceLang === 'en' ? 'en' : 'ms';
    } catch (e) {
        return 'ms';
    }
}

const EXAMPLES = {
    ms: { room: 'Bilik 1', otherRoom: 'Bilik Rawatan', counter: 'Kaunter 1' },
    en: { room: 'Room 1', otherRoom: 'Treatment Room', counter: 'Counter 1' }
};
function applyPlaceholders() {
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        el.placeholder = t(el.dataset.i18nPlaceholder, EXAMPLES[announceLanguage()]);
    });
}

function applyLanguage() {
    document.documentElement.lang = currentLang;
    document.title = t(document.body.dataset.titleKey || 'title');
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
    applyPlaceholders();
    document.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
}

// ============================================
// THEME (light / dark / follow the device)
// ============================================
const phoneQuery = window.matchMedia ? window.matchMedia('(max-width: 560px) and (pointer: coarse)') : null;

// Phone, numbers only: number keys on the page instead of the phone's own keyboard,
// which hides the patient being called. With names that keyboard is needed anyway,
// so there it does the numbers too. The Call buttons move in and work the same.
function initKeypad(numberInput) {
    if (!phoneQuery || useName()) return;
    const pad = document.getElementById('keypad');
    const call = document.getElementById('add-patient');
    const callNext = document.getElementById('call-next');
    const form = call.parentNode;

    const place = () => {
        const phone = phoneQuery.matches;
        pad.hidden = !phone;
        numberInput.inputMode = phone ? 'none' : 'numeric';
        if (phone) {
            pad.append(callNext, call);
        } else {
            form.append(call);
            form.after(callNext);
        }
    };
    place();
    if (phoneQuery.addEventListener) phoneQuery.addEventListener('change', place);

    // A tap can be felt (Android; iPhones ignore it)
    pad.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button:not(:disabled)') && navigator.vibrate) navigator.vibrate(12);
        // The number field keeps the cursor while the keys are used
        if (e.target.closest('.key')) e.preventDefault();
    });
    pad.addEventListener('click', (e) => {
        const key = e.target.closest('.key');
        if (!key) return;
        const typed = numberInput.value;
        const value = { clear: '', back: typed.slice(0, -1) }[key.dataset.key] ?? typed + key.dataset.key;
        if (value.length > 4) return;
        numberInput.value = value;
        numberInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
}

const MOTION_KEY = 'clinicAnimations';
const stillQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

// Animations on this PC: as chosen in the menu, or as Windows is set until then
function applyMotion() {
    let saved = null;
    try { saved = localStorage.getItem(MOTION_KEY); } catch (e) { /* storage unavailable */ }
    const on = saved === 'on' || (saved !== 'off' && !(stillQuery && stillQuery.matches));
    document.documentElement.setAttribute('data-motion', on ? 'on' : 'off');
}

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

if (stillQuery && stillQuery.addEventListener) stillQuery.addEventListener('change', applyMotion);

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

// Times look the same everywhere: in the clock, the current call and the list
function timeLocale() { return currentLang === 'ms' ? 'ms-MY' : 'en-GB'; }
function clockTime(date = new Date()) {
    return date.toLocaleTimeString(timeLocale(), { hour: '2-digit', minute: '2-digit' });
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
// ============================================
// CALL LOG: what happened in the last 90 days, to check afterwards.
// On one PC it is in this browser (IndexedDB, as localStorage is too small);
// with a shared queue the server on the host PC writes and keeps it.
// ============================================
const LOG_DAYS = 90; // same as LOG_DAYS in queue.rs

const callLog = {
    db: null,

    open() {
        this.db ||= new Promise((resolve, reject) => {
            const request = indexedDB.open('clinicCallLog', 1);
            request.onupgradeneeded = () => {
                request.result.createObjectStore('events', { autoIncrement: true }).createIndex('day', 'day');
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        return this.db;
    },

    // Runs `work` on the entries; what its request found is the answer
    async use(mode, work) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const change = db.transaction('events', mode);
            const request = work(change.objectStore('events'));
            change.oncomplete = () => resolve(request && request.result);
            change.onerror = change.onabort = () => reject(change.error);
        });
    },

    prune(events) {
        const start = new Date();
        start.setDate(start.getDate() - LOG_DAYS);
        const old = events.index('day').openCursor(IDBKeyRange.upperBound(start.toLocaleDateString('en-CA'), true));
        old.onsuccess = () => {
            if (!old.result) return;
            old.result.delete();
            old.result.continue();
        };
    },

    // A log that can't be written never stops a call
    async add(event, patient = {}) {
        if (SHARED) return;
        const { ticket = null, name = '', counter = '' } = patient;
        const entry = { day: todayKey(), at: Date.now(), event, ticket, name, counter, staff: '' };
        try {
            await this.use('readwrite', events => {
                this.prune(events);
                events.add(entry);
            });
        } catch (e) {
            console.warn('Failed to write the call log:', e);
        }
    },

    // The days that have entries, newest first, and the entries of `day` (or of the newest)
    async read(day) {
        if (SHARED) {
            const res = await fetch(`api/log?${new URLSearchParams({ day })}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.json();
        }
        const days = [];
        await this.use('readwrite', events => {
            this.prune(events);
            const each = events.index('day').openKeyCursor(null, 'prevunique');
            each.onsuccess = () => {
                if (!each.result) return;
                days.push(each.result.key);
                each.result.continue();
            };
        });
        const shown = days.includes(day) ? day : days[0] || '';
        const entries = await this.use('readonly', events => events.index('day').getAll(shown));
        return { days, day: shown, entries: entries.reverse() };
    },

    clear() {
        return SHARED ? sharedLink.post('clear-log', {}) : this.use('readwrite', events => events.clear());
    }
};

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

        this.ticketCounter = 0;
        this.saveToStorage();
    }

    // Today's patient with this number, if it was called before
    findTicket(ticket) {
        return [this.currentlyCalling, ...this.calledList].find(p => p && p.ticket === ticket);
    }

    // The number after the last new one, without those already used
    nextNumber() {
        const used = new Set([this.currentlyCalling, ...this.calledList].map(p => p && p.ticket));
        let next = this.ticketCounter + 1;
        while (used.has(next)) next++;
        return next;
    }

    // Marks the fields to correct and says why under the form, until they are corrected
    showEntryError(fields, message) {
        fields.forEach(el => {
            el.classList.add('input-error');
            el.setAttribute('aria-invalid', 'true');
        });
        document.getElementById('entry-error').textContent = message;
        fields[0].focus();
    }

    clearEntryError(el) {
        el.classList.remove('input-error');
        el.removeAttribute('aria-invalid');
        if (!document.querySelector('.add-form .input-error')) document.getElementById('entry-error').textContent = '';
    }

    // What staff typed, checked, or null with the missing fields marked
    readEntry(name, counter, number) {
        const nameEl = document.getElementById('patient-name');
        const counterEl = document.getElementById('counter-name');
        const cleanCounter = !useRoom() ? '' : cleanRoom(counter);

        // With queue numbers switched on, staff type the number themselves
        const manualNumber = showQueueNumber();
        const numberEl = document.getElementById('queue-number');
        const ticket = manualNumber ? parseInt(String(number).replace(/\D/g, ''), 10) : NaN;

        // A patient who was called before doesn't need the name again
        const known = this.findTicket(ticket);
        const cleanName = !useName() ? '' : name.trim().replace(/\s+/g, ' ').toLocaleUpperCase() || (known ? known.name : '');

        const missing = [];
        if (manualNumber && !(ticket >= 1 && ticket <= 9999)) missing.push(numberEl);
        if (useName() && !/\p{L}/u.test(cleanName)) missing.push(nameEl);
        if (useRoom() && !/[\p{L}\p{N}]/u.test(cleanCounter)) missing.push(counterEl);

        if (missing.length > 0) {
            const only = missing.length === 1 ? missing[0] : null;
            this.showEntryError(missing, t(only === numberEl ? 'needNumber'
                : only === nameEl ? (cleanName ? 'nameLetters' : 'needName')
                : only === counterEl ? 'needRoom'
                : missing.includes(numberEl) ? 'needFields' : 'needBoth'));
            return null;
        }
        return { ticket, name: cleanName, counter: cleanCounter };
    }

    // A number that was called before is called again: the same patient, perhaps for another room
    addPatient(name, counter, number = '') {
        this.rolloverIfNewDay();

        const entry = this.readEntry(name, counter, number);
        if (!entry) return false;
        const { ticket } = entry;
        const manualNumber = showQueueNumber();

        const known = manualNumber && this.findTicket(ticket);
        if (known) return known === this.currentlyCalling ? this.recallPatient(entry) : this.recallFromList(known.id, entry);

        const patient = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            ticket: manualNumber ? ticket : this.nextNumber(),
            name: entry.name,
            counter: entry.counter,
            addedTime: clockTime(),
            callCount: 0
        };

        this.ticketCounter = patient.ticket;

        // A new patient is called straight away; whoever was being called
        // moves into today's called list.
        this.startCall(patient);
        this.showNotification(showQueueNumber() && useName()
            ? t('nowCalling', { name: patient.name, ticket: formatTicket(patient.ticket) })
            : t('nowCallingPlain', { name: patientLabel(patient) }), 'success');
        return patient;
    }

    // Move whoever is being called into today's called list (most recent first)
    archiveCurrent(arrived, noResponse) {
        if (!this.currentlyCalling) return;
        this.currentlyCalling.arrived = !!arrived;
        this.currentlyCalling.noResponse = !!noResponse;
        this.calledList.unshift(this.currentlyCalling);
        this.currentlyCalling = null;
    }

    startCall(patient) {
        this.archiveCurrent(false);
        this.currentlyCalling = patient;
        patient.callCount = 1;
        patient.lastCalledTime = clockTime();
        this.totalCalled++;
        this.saveToStorage();
        callLog.add('call', patient);
        return patient;
    }

    // What staff typed for a patient who is called again; an empty field stays as it was
    updateEntry(patient, { name, counter }) {
        patient.name = name || patient.name;
        patient.counter = counter || patient.counter;
    }

    // Call someone from the called list again
    recallFromList(id, entry = {}) {
        this.rolloverIfNewDay();

        const index = this.calledList.findIndex(p => String(p.id) === String(id));
        if (index === -1) return null;

        const [patient] = this.calledList.splice(index, 1);
        this.archiveCurrent(false);

        patient.before = {
            time: patient.lastCalledTime, counter: patient.counter,
            status: patient.noResponse ? 'cna' : patient.arrived ? 'arrived' : ''
        };
        this.updateEntry(patient, entry);
        patient.arrived = false;
        patient.noResponse = false;
        patient.callCount = (patient.callCount || 1) + 1;
        patient.lastCalledTime = clockTime();
        this.currentlyCalling = patient;
        this.totalRecalls++;
        this.saveToStorage();
        callLog.add('recall', patient);

        this.showNotification(t('recalling', { name: patientLabel(patient), n: patient.callCount }), 'warning');
        return patient;
    }

    recallPatient(entry = {}) {
        if (!this.currentlyCalling) {
            this.showNotification(t('noCurrent'), 'error');
            return null;
        }

        this.updateEntry(this.currentlyCalling, entry);
        this.currentlyCalling.callCount = (this.currentlyCalling.callCount || 1) + 1;
        this.currentlyCalling.lastCalledTime = clockTime();
        this.totalRecalls++;

        this.showNotification(
            t('recalling', { name: patientLabel(this.currentlyCalling), n: this.currentlyCalling.callCount }), 'warning');
        this.saveToStorage();
        callLog.add('recall', this.currentlyCalling);
        return this.currentlyCalling;
    }

    // Patient did not answer: keep them in today's list, marked
    markNoResponse() {
        if (!this.currentlyCalling) {
            this.showNotification(t('noCurrent'), 'error');
            return false;
        }

        const name = patientLabel(this.currentlyCalling);
        const calls = this.currentlyCalling.callCount || 1;

        callLog.add('cna', this.currentlyCalling);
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

        const name = patientLabel(this.currentlyCalling);
        const calls = this.currentlyCalling.callCount || 1;

        callLog.add('arrived', this.currentlyCalling);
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
        setTimeout(() => {
            notification.classList.add('is-leaving');
            setTimeout(() => notification.remove(), 180);
        }, duration);
    }

    // After a button is used from the keyboard, go back to typing the next
    // patient. The button itself is redrawn, which would lose the focus.
    // (Not after a tap or click: that would open the keyboard on a phone.)
    focusEntry(e) {
        if (e.detail === 0) document.getElementById(showQueueNumber() ? 'queue-number' : 'patient-name').focus();
    }

    bindEvents() {
        // Called list: recall button
        document.getElementById('called-list').addEventListener('click', (e) => {
            const item = e.target.closest('.queue-item');
            if (!item || !e.target.closest('.recall-btn')) return;
            const patient = this.recallFromList(item.dataset.id);
            if (patient) {
                speechEngine.callPatient(patient.name, patient.counter, patient.ticket);
                callCooldown.start();
                this.updateUI();
                this.focusEntry(e);
            }
        });

        // Currently calling: recall / arrived buttons
        document.getElementById('calling-display').addEventListener('click', (e) => {
            if (e.target.closest('#recall-patient')) {
                const patient = this.recallPatient();
                if (patient) {
                    speechEngine.callPatient(patient.name, patient.counter, patient.ticket);
                    callCooldown.start();
                    this.updateUI();
                }
            } else if (e.target.closest('#no-response')) {
                if (this.markNoResponse()) this.updateUI();
            } else if (e.target.closest('#patient-arrived')) {
                if (this.markPatientArrived()) this.updateUI();
            } else return;
            this.focusEntry(e);
        });
    }

    // "10:05, KAUNTER 1, No response": the call before this one, or ''
    beforeText({ before }) {
        if (!before) return '';
        const outcome = { cna: 'cnaTag', arrived: 'arrivedTag' }[before.status];
        const info = [before.time, useRoom() && before.counter, before.staff, outcome && t(outcome)];
        return t('calledBefore', { info: info.filter(Boolean).join(', ') });
    }

    // The queue number: 9% of the screen height (at most 80px). The room is 75% of it (style.css).
    // Smaller when the room would not fit on one line or, on a PC, the buttons would be out of view.
    fitCall() {
        const display = document.getElementById('calling-display');
        const texts = display.querySelectorAll('.calling-eyebrow strong, .name-number, .calling-room');
        if (!texts.length) return;
        const setSize = (px) => display.style.setProperty('--call-size', `${px}px`);
        const MIN = window.innerWidth < 992 ? 40 : 44; // a longer room takes two lines
        const MAX = Math.min(80, Math.max(56, window.innerHeight * 0.09));

        setSize(100);
        let size = MAX;
        texts.forEach(el => {
            el.style.cssText = 'white-space: nowrap; max-width: none; width: max-content';
            const { paddingLeft, paddingRight } = getComputedStyle(el);
            const padding = parseFloat(paddingLeft) + parseFloat(paddingRight);
            size = Math.min(size, (display.clientWidth - padding - 2) / (el.offsetWidth - padding) * 100);
            el.style.cssText = '';
        });
        size = Math.max(MIN, Math.floor(size));
        setSize(size);

        const card = document.getElementById('currently-calling');
        // App bar, gaps and the smallest height of Previous calls
        const others = 136 + (parseFloat(getComputedStyle(document.querySelector('.called')).flexBasis) || 160);
        const tooTall = () => card.offsetHeight > window.innerHeight - others;
        if (!window.matchMedia('(min-width: 992px)').matches || !tooTall()) return;
        let low = Math.min(size, 48);
        while (size - low > 1) {
            const middle = Math.floor((low + size) / 2);
            setSize(middle);
            if (tooTall()) size = middle;
            else low = middle;
        }
        setSize(low);
    }

    updateUI() {
        const next = this.nextNumber();
        document.getElementById('call-next').hidden = !showQueueNumber() || !(next <= 9999);
        document.getElementById('call-next-text').textContent = t(useName() ? 'fillNext' : 'callNext', { n: formatTicket(next) });

        // Previous calls (with a one-tap recall)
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
                const name = escapeHtml(patientLabel(patient));
                const nameShown = !showNum || (useName() && patient.name);
                const room = useRoom() ? patient.counter : '';
                const calls = patient.callCount || 1;
                return `
                <div class="queue-item${showNum ? '' : ' no-num'}" data-id="${escapeHtml(patient.id)}">
                    ${showNum ? `<div class="queue-number"><span class="hash">#</span>${formatTicket(patient.ticket)}</div>` : ''}
                    <div class="queue-info">
                        ${nameShown ? `<div class="patient-name">${name}</div>` : ''}
                        <div class="queue-meta">
                            ${room ? `<span class="room-tag counter-name">${escapeHtml(room)}</span>` : ''}
                            <span class="queue-time">${escapeHtml(t('calledAt', { time: patient.lastCalledTime || '' }))}${calls > 1 ? ' &middot; ' + escapeHtml(t('calledTimes', { n: calls })) : ''}</span>
                            ${patient.staff ? `<span class="staff-tag${patient.serving ? ' is-serving' : ''}">${escapeHtml(t(patient.serving ? 'servedBy' : 'calledBy', { staff: patient.staff }))}</span>` : ''}
                            ${patient.noResponse ? `<span class="cna-tag" title="${escapeHtml(t('cnaTitle'))}"><i class="fas fa-phone-slash" aria-hidden="true"></i> ${escapeHtml(t('cnaTag'))}</span>` : ''}
                            ${patient.arrived ? `<span class="arrived-tag"><i class="fas fa-check" aria-hidden="true"></i> ${escapeHtml(t('arrivedTag'))}</span>` : ''}
                        </div>
                    </div>
                    <div class="queue-actions">
                        <button class="icon-btn call-btn recall-btn"${patient.serving || patient.busy ? ' data-blocked' : ''} title="${escapeHtml(t('recallThis'))}" aria-label="${escapeHtml(t('recallThis'))}: ${name}">
                            <i class="fas fa-redo" aria-hidden="true"></i>
                        </button>
                    </div>
                </div>`;
            }).join('');
        }

        this.renderShowAll();

        // Now serving
        const callingDisplay = document.getElementById('calling-display');
        callingDisplay.classList.remove('is-new', 'is-again'); // a redraw alone doesn't move
        const callingCard = document.getElementById('currently-calling');
        callingCard.classList.toggle('active', !!this.currentlyCalling);

        const status = document.getElementById('serving-status');
        status.dataset.i18n = this.currentlyCalling ? 'statusCalling' : 'statusIdle';
        status.textContent = t(status.dataset.i18n);

        if (this.currentlyCalling) {
            const p = this.currentlyCalling;
            const callCount = p.callCount || 1;
            // A number is largest; long names step down in size so they stay on two lines
            const label = patientLabel(p);
            const room = useRoom() ? p.counter : '';
            const nameLength = [...label].length;
            const nameSize = nameLength > 48 ? ' name-xl' : nameLength > 28 ? ' name-lg' : nameLength > 14 ? ' name-md' : useName() && p.name ? '' : ' name-number';
            callingDisplay.innerHTML = `
                ${showQueueNumber() && useName() && p.name ? `<div class="calling-eyebrow"><span>${escapeHtml(t('ticket'))}</span> <strong><span class="hash">#</span>${formatTicket(p.ticket)}</strong></div>` : ''}
                <div class="calling-body">
                    <div class="calling-name${nameSize}" title="${escapeHtml(label)}">${escapeHtml(label).replace(/^#(?=\d+$)/, '<span class="hash">#</span>')}</div>
                    ${room ? `<div class="calling-room">
                        <span class="sr-only">${escapeHtml(t('goTo'))} </span><span>${escapeHtml(room)}</span>
                    </div>` : ''}
                </div>
                <div class="call-notes">
                    <div class="call-info"><i class="far fa-clock" aria-hidden="true"></i>${escapeHtml(callCount > 1 ? t('calledMany', { n: callCount }) : t('calledOnce'))} &middot; ${escapeHtml(t('lastCalled', { time: p.lastCalledTime || t('justNow') }))}</div>
                    ${p.before ? `<div class="before-note">${escapeHtml(this.beforeText(p))}</div>` : ''}
                </div>
                ${SHARED ? `<div class="announce-state is-${escapeHtml(p.announce)}">${escapeHtml(this.announceText(p))}</div>` : ''}
                <div class="calling-controls">
                    <button id="patient-arrived" class="btn btn-primary btn-arrived" aria-keyshortcuts="F4">
                        <i class="fas fa-check" aria-hidden="true"></i> <span class="btn-text">${escapeHtml(t('arrived'))}</span> <kbd aria-hidden="true">F4</kbd>
                    </button>
                    <button id="recall-patient" class="btn btn-secondary"${p.busy ? ' data-blocked' : ''} aria-keyshortcuts="F2">
                        <i class="fas fa-redo" aria-hidden="true"></i> <span class="btn-text">${escapeHtml(t('recall'))}</span> <kbd aria-hidden="true">F2</kbd>
                    </button>
                    <button id="no-response" class="btn btn-secondary" aria-keyshortcuts="F8">
                        <i class="fas fa-phone-slash" aria-hidden="true"></i> <span class="btn-text">${escapeHtml(t('noResponse'))}</span> <kbd aria-hidden="true">F8</kbd>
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

        this.fitCall();

        // Statistics
        document.getElementById('total-called').textContent = this.totalCalled;
        document.getElementById('total-recalls').textContent = this.totalRecalls;

        callCooldown.render();

        // Several redraws in a row: one animation, for what changed in all of them
        if (window.requestAnimationFrame && !this.motionFrame) {
            this.motionFrame = requestAnimationFrame(() => {
                this.motionFrame = 0;
                this.showChanges();
            });
        }
    }

    // Phone: the list is cut to the latest three (style.css) until staff open it
    renderShowAll() {
        const list = document.getElementById('called-list');
        const button = document.getElementById('show-all');
        const count = this.calledList.length;
        const open = list.classList.contains('is-all');
        button.hidden = count <= 3;
        button.setAttribute('aria-expanded', String(open));
        button.textContent = open ? t('showFewer') : t('showAll', { n: count });
    }

    // Small movements for what is new since the last time. Nothing moves when the
    // page opens or when it is redrawn without a change.
    showChanges() {
        const p = this.currentlyCalling;
        const now = {
            call: p ? p.id : null, times: p ? p.callCount || 1 : 0,
            rows: new Set(this.calledList.map(c => String(c.id))),
            called: this.totalCalled, recalls: this.totalRecalls
        };
        const before = this.shown;
        this.shown = now;
        if (!before) return;

        const play = (el, name) => {
            el.classList.remove('is-new', 'is-again', 'is-bumped');
            void el.offsetWidth; // start again from the beginning
            el.classList.add(name);
        };
        const display = document.getElementById('calling-display');
        if (now.call !== before.call) play(display, 'is-new');
        else if (now.times > before.times) play(display, 'is-again');

        document.querySelectorAll('#called-list .queue-item').forEach(row => {
            if (!before.rows.has(row.dataset.id)) play(row, 'is-new');
        });
        if (now.rows.size > before.rows.size) play(document.getElementById('called-count'), 'is-bumped');
        if (now.called > before.called) play(document.getElementById('total-called'), 'is-bumped');
        if (now.recalls > before.recalls) play(document.getElementById('total-recalls'), 'is-bumped');
    }
}

// Several staff PCs, one queue (installer build, several PCs). The server holds the
// data; this shows it from the side of the staff member using this PC.
class SharedQueueManager extends QueueManager {
    loadFromStorage() { }
    saveToStorage() { }
    rolloverIfNewDay() { }
    nextNumber() { return this.next; }

    // Copy the server's state into what updateUI() draws
    show(state, connected) {
        const staff = sharedLink.staff();
        const online = new Set(state ? state.online.map(o => o.staff) : []);
        const calls = (state ? state.calls : []).map(c => {
            const mine = c.staff === staff;
            const busy = c.announce === 'waiting' || c.announce === 'playing';
            const serving = c.status === 'current' && !mine && online.has(c.staff);
            return {
                ...c,
                lastCalledTime: clockTime(new Date(c.lastCalled)),
                arrived: c.status === 'arrived',
                noResponse: c.status === 'cna',
                mine, busy, serving,
                before: c.before && { ...c.before, time: clockTime(new Date(c.before.at)) },
                ahead: state.waiting.indexOf(c.id)
            };
        });
        this.currentlyCalling = calls.find(c => c.mine && c.status === 'current') || null;
        this.calledList = calls.filter(c => c !== this.currentlyCalling);
        this.next = state ? state.nextNumber : NaN;
        this.totalCalled = state ? state.totals.called : 0;
        this.totalRecalls = state ? state.totals.recalls : 0;

        const banner = document.getElementById('shared-banner');
        const problem = !connected ? 'notConnected' : !state.ready ? 'noSpeaker' : '';
        banner.hidden = !problem;
        if (problem) {
            const text = banner.querySelector('span');
            text.dataset.i18n = problem;
            text.textContent = t(problem);
        }

        // Redrawing takes the focus away from a button that is being used
        const focused = document.activeElement && document.activeElement.closest('#calling-display button');
        this.updateUI();
        const again = focused && document.getElementById(focused.id);
        if (again) again.focus();
    }

    async send(action, body) {
        if (this.sending) return false;
        this.sending = true;
        try {
            await sharedLink.post(action, { staff: sharedLink.staff(), ...body });
            return true;
        } catch (e) {
            const { error, staff, counter, number } = e.info;
            const messages = {
                offline: 'notConnected', no_speaker: 'noSpeaker',
                served_by: 'servedByToast', still_announcing: 'stillAnnouncing', not_yours: 'notYours'
            };
            if (error === 'served_by' && action === 'call') {
                this.confirmTicket = number; // calling the same number again takes the patient over
                const who = useRoom() && counter ? `${staff} (${counter})` : staff;
                this.showEntryError([document.getElementById('queue-number')],
                    t('servedConfirm', { n: formatTicket(number), staff: who }));
            } else {
                this.showNotification(t(messages[error] || 'requestFailed', { staff }), 'error', null, 5000);
            }
            return false;
        } finally {
            this.sending = false;
        }
    }

    // `next`: the number is the one offered as next. If another PC took it, the server gives the one after.
    async addPatient(name, counter, number = '', next = false) {
        if (this.sending) return null;
        const entry = this.readEntry(name, counter, number);
        if (!entry) return null;
        const force = this.confirmTicket === entry.ticket;
        this.confirmTicket = null;
        const called = await this.send('call', {
            name: entry.name, counter: entry.counter, number: showQueueNumber() ? entry.ticket : null, next, force
        });
        if (!called) return null;
        const patient = this.currentlyCalling;
        if (patient && patient.callCount > 1) {
            this.showNotification(t('recalling', { name: patientLabel(patient), n: patient.callCount }), 'warning');
        } else {
            this.showNotification(t('nowCallingPlain', { name: patient ? patientLabel(patient) : '' }), 'success');
        }
        return patient || entry;
    }

    async recall(patient) {
        if (!patient) return;
        // Only a locked room is this PC's own counter; otherwise it is the last patient's
        const room = document.getElementById('counter-name');
        const counter = useRoom() && room.disabled ? cleanRoom(room.value) : null;
        if (await this.send('recall', { id: patient.id, counter })) {
            this.showNotification(t('recalling', { name: patientLabel(patient), n: patient.callCount + 1 }), 'warning');
        }
    }

    async finish(outcome) {
        const patient = this.currentlyCalling;
        if (patient && await this.send('outcome', { id: patient.id, outcome })) {
            this.showNotification(t(outcome === 'cna' ? 'markedCna' : 'markedArrived',
                { name: patientLabel(patient), n: patient.callCount }), outcome === 'cna' ? 'warning' : 'success');
        }
    }

    bindEvents() {
        document.getElementById('called-list').addEventListener('click', (e) => {
            const item = e.target.closest('.queue-item');
            if (!item || !e.target.closest('.recall-btn')) return;
            this.recall(this.calledList.find(p => String(p.id) === item.dataset.id));
            this.focusEntry(e);
        });
        document.getElementById('calling-display').addEventListener('click', (e) => {
            if (e.target.closest('#recall-patient')) this.recall(this.currentlyCalling);
            else if (e.target.closest('#no-response')) this.finish('cna');
            else if (e.target.closest('#patient-arrived')) this.finish('arrived');
            else return;
            this.focusEntry(e);
        });
    }

    // Has this patient's call been heard yet?
    announceText(p) {
        if (p.announce === 'waiting') {
            return p.ahead > 0 ? t('announceWaitingBehind', { n: p.ahead }) : t('announceWaiting');
        }
        return t({ playing: 'announcePlaying', missed: 'announceMissed' }[p.announce] || 'announceDone');
    }
}

// Speaks the waiting announcements one after another (speaker.html)
const announcer = {
    running: false,
    lastStart: -Infinity,

    async run() {
        if (this.running) return;
        this.running = true;
        try {
            for (;;) {
                const gap = this.lastStart + cooldownSeconds() * 1000 - performance.now();
                if (gap > 0) await new Promise(resolve => setTimeout(resolve, gap));

                // Between two calls is the time to load an updated display
                if (sharedLink.connected && sharedLink.outdated()) {
                    window.parent.location.reload();
                    return;
                }
                const { state, connected, page } = sharedLink;
                const next = state && state.next;
                if (!next || !connected || state.speaker !== page) return;
                try {
                    await sharedLink.post('announce', { page, id: next.id, event: 'start' });
                } catch (e) {
                    return; // the next update from the server tries again
                }
                this.lastStart = performance.now();
                const quiet = speechEngine.whenQuiet();
                speechEngine.callPatient(next.name, next.counter, next.ticket);
                await quiet;
                await this.finished(page, next.id);
                await new Promise(resolve => setTimeout(resolve, 600));
            }
        } finally {
            this.running = false;
        }
    },

    // The server must know, or the call would stay "Announcing now"
    async finished(page, id) {
        for (;;) {
            try {
                return await sharedLink.post('announce', { page, id, event: 'done' });
            } catch (e) {
                if (e.info.error !== 'offline') return undefined;
                await new Promise(resolve => setTimeout(resolve, 2000));
            }
        }
    }
};

// ============================================
// CALL COOLDOWN: after any call, new calls and recalls wait
// ============================================
const COOLDOWN_DEFAULT = 8; // seconds; changed in Settings
const COOLDOWN_MAX = 60;
const VOICE_WAIT_MAX = 30000; // ms; some voices never report that they finished
const callCooldown = {
    from: 0,
    until: 0,
    voiceUntil: 0,
    timer: null,

    secondsLeft() {
        return Math.max(0, Math.ceil((this.until - performance.now()) / 1000));
    },

    // The set time is over but the call is still being spoken
    waitingForVoice() {
        return speechEngine.announcing && performance.now() < this.voiceUntil;
    },

    active() {
        return this.secondsLeft() > 0 || this.waitingForVoice();
    },

    start() {
        // Even when it is off, a quick double-click must not call twice
        this.from = performance.now();
        this.until = this.from + Math.max(cooldownSeconds() * 1000, 700);
        this.voiceUntil = cooldownSeconds() ? performance.now() + VOICE_WAIT_MAX : 0;
        document.querySelectorAll('.cooling').forEach(btn => {
            btn.classList.remove('cooling');
            void btn.offsetWidth; // fill from the start again
        });
        clearInterval(this.timer);
        this.timer = setInterval(() => this.render(), 100);
        this.render();
    },

    // Buttons that call are off and fill up (an animation in style.css). updateUI()
    // redraws some of them, so it runs this again: a new button joins in part-way.
    render() {
        const active = this.active();
        if (!active) clearInterval(this.timer);
        document.querySelectorAll('#add-patient, #call-next, #recall-patient, .recall-btn').forEach(btn => {
            btn.disabled = active || 'blocked' in btn.dataset;
        });
        document.querySelectorAll('#add-patient, #recall-patient').forEach(btn => {
            const cooling = btn.classList.contains('cooling');
            if (active && !cooling) {
                btn.classList.remove('is-ready');
                btn.style.setProperty('--wait-time', `${Math.round(this.until - this.from)}ms`);
                btn.style.setProperty('--wait-passed', `${Math.round(this.from - performance.now())}ms`);
            } else if (!active && cooling) btn.classList.add('is-ready');
            btn.classList.toggle('cooling', active);
        });
    }
};

// ============================================
// SPEECH ENGINE
// ============================================
// Malay voices served by the local helper (server.py). `match` finds the
// same voice when Windows already has it installed as a system voice.
const HELPER_VOICES = [
    { id: 'yasmin', option: 'helper-yasmin', match: 'Yasmin', labelKey: 'yasminOption' },
    { id: 'osman', option: 'helper-osman', match: 'Osman', labelKey: 'osmanOption' }
];
const LEGACY_YASMIN_OPTION = 'yasmin-local'; // saved by older versions
const isMalayNeural = (name) => HELPER_VOICES.some(h => name.includes(h.match));

// Pre-recorded clips, joined into a sentence. They need no internet, but can
// only say these words. One voice per announcement language; clip names are
// paths under assets/ without ".mp3".
const recordedVoice = (option, labelKey, folder, digits, go, places) => {
    const clip = (name) => `${folder}/${name}`;
    return {
        option, labelKey,
        digits: digits.map((word, i) => clip(`${i}_${word}`)),
        go: clip(go),
        places: Object.fromEntries(Object.entries(places).map(([kind, name]) => [kind, clip(name)]))
    };
};
const PLACE_NAMES = {
    ms: {
        room: 'bilik', counter: 'kaunter', pharmacy: 'farmasi', lab: 'makmal', payment: 'pembayaran',
        registration: 'pendaftaran', station: 'stesen', level: 'tingkat'
    },
    en: {
        room: 'room', counter: 'counter', pharmacy: 'pharmacy', lab: 'lab', payment: 'payment',
        registration: 'registration', station: 'station', level: 'level'
    }
};
const RECORDED = {
    ms: recordedVoice('recorded-yasmin', 'recordedOption', 'voice-yasmin',
        ['kosong', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'lapan', 'sembilan'],
        'sila_ke', PLACE_NAMES.ms),
    en: recordedVoice('recorded-emma', 'recordedOptionEn', 'voice-emma',
        ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'],
        'please_go_to', PLACE_NAMES.en)
};
// Words staff may type as a room -> kind of place
const RECORDED_PLACES = {
    bilik: 'room', room: 'room',
    kaunter: 'counter', counter: 'counter',
    farmasi: 'pharmacy', pharmacy: 'pharmacy',
    makmal: 'lab', lab: 'lab', laboratory: 'lab',
    pembayaran: 'payment', payment: 'payment',
    pendaftaran: 'registration', registration: 'registration',
    stesen: 'station', station: 'station',
    tingkat: 'level', level: 'level'
};
// Rooms offered in Settings, in the announcement language: each can be said with the clips above
const ROOM_CHOICES = ['bilik', 'kaunter', 'kaunter farmasi', 'kaunter pembayaran',
    'kaunter pendaftaran', 'kaunter makmal', 'farmasi', 'makmal', 'pembayaran',
    'pendaftaran', 'stesen', 'tingkat'];
const RECORDED_PAUSE = 250; // ms, where the sentence has a comma

// A room as kinds of place and numbers, in the word order of the language, or
// null when it has another word. "Kaunter farmasi 2" is "pharmacy counter 2".
function roomParts(room, lang) {
    // "Bilik 1", "bilik1" and "Kaunter-2" all split into words and digits
    const words = room.toLowerCase().match(/\d+|[^\d\s\-.,#]+/g) || [];
    if (!words.every(word => /^\d+$/.test(word) || Object.hasOwn(RECORDED_PLACES, word))) return null;
    const parts = words.map(word => RECORDED_PLACES[word] || word);
    const isDesk = (part) => ['pharmacy', 'lab', 'payment', 'registration'].includes(part);
    if (lang === 'en' ? parts[0] === 'counter' && isDesk(parts[1]) : isDesk(parts[0]) && parts[1] === 'counter') {
        parts.splice(0, 2, parts[1], parts[0]);
    }
    return parts;
}

// The same room in the announcement language: "KAUNTER MAKMAL 2" <-> "LAB
// COUNTER 2". Names with other words, or already in that language, stay as typed.
function roomInLanguage(room, lang) {
    const parts = roomParts(room, lang);
    const isMalay = (word) => PLACE_NAMES.ms[RECORDED_PLACES[word]] === word;
    const words = room.toLowerCase().match(/[^\d\s\-.,#]+/g) || [];
    if (!parts || words.every(word => isMalay(word) === (lang === 'ms'))) return room;
    return parts.map(part => PLACE_NAMES[lang][part] || part).join(' ').toLocaleUpperCase();
}

// Clips for "sila ke <room>", or null when the room has a word without a clip
function recordedRoom(room, lang) {
    const { go, digits, places } = RECORDED[lang];
    const parts = roomParts(room, lang);
    if (!parts || !parts.length) return null;
    return [go, ...parts.flatMap(part => places[part] || [...part].map(d => digits[+d]))];
}

// Clips for a call, as phrases with a short pause between them, or null when
// the recordings can't say all of it (a name, or a room with other words).
function recordedCall(name, ticket, room, lang) {
    if (!ticket || (name && callMode() !== 'number')) return null;
    const number = [...formatTicket(ticket)].map(d => RECORDED[lang].digits[+d]);
    if (!room) return [number];
    const place = recordedRoom(room, lang);
    return place && [number, place];
}

// What the recordings can say of a call when no other voice can: the
// number, and the room if it has clips. Null when the call has no number.
function recordedBackup(name, ticket, room, lang) {
    if (!ticket || (name && callMode() === 'name')) return null;
    const number = [...formatTicket(ticket)].map(d => RECORDED[lang].digits[+d]);
    const place = room && recordedRoom(room, lang);
    return place ? [number, place] : [number];
}

const ONLINE_VOICE_LIMIT = 4000; // ms to wait for each online voice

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
        this.chimeVolume = typeof this.settings.chimeVolume === 'number' ? this.settings.chimeVolume : 0.5;

        // Yasmin / Osman (Malay) via the local helper server (server.py)
        this.helperAvailable = false;
        this.helperVoice = null; // 'yasmin', 'osman' or null for a browser voice
        this.helperAudio = null;

        // Recorded clips. When on, the voices above are the fallback for
        // calls the clips can't say.
        this.recorded = false;
        this.announcing = false; // from the chime until the voice has finished
        this.recordedClips = {};
        this.recordedAudio = null;
        this.recordedRun = 0; // changes on every stop, which ends a running sentence

        // Once per computer: move a Malay voice saved before the recordings
        // existed to the recorded voice. A voice picked after this is kept.
        if (!this.settings.recordedMoved) {
            this.settings.voice = RECORDED.ms.option;
            this.settings.recordedMoved = true;
            this.saveSettings(false);
        }

        this.init();
    }

    loadSettings() {
        try {
            return JSON.parse(localStorage.getItem('clinicVoiceSettings')) || {};
        } catch (e) {
            return {};
        }
    }

    saveSettings(share = true) {
        const saved = {
            voice: this.settings.voice,
            voiceEn: this.settings.voiceEn,
            recordedMoved: this.settings.recordedMoved,
            announceLang: this.announceLang,
            volume: this.volume,
            chimeVolume: this.chimeVolume,
            rate: this.rate
        };
        try {
            localStorage.setItem('clinicVoiceSettings', JSON.stringify(saved));
        } catch (e) { /* storage unavailable */ }
        if (share) shareSettings('voice', saved);
    }

    // Shared queue: another PC changed the voice settings
    reloadSettings() {
        this.settings = this.loadSettings();
        const number = (value, normal) => typeof value === 'number' ? value : normal;
        this.announceLang = this.settings.announceLang === 'en' ? 'en' : 'ms';
        this.volume = number(this.settings.volume, 1);
        this.rate = number(this.settings.rate, 1);
        this.chimeVolume = number(this.settings.chimeVolume, 0.5);
        this.loadVoices();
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
                const slot = this.announceLang === 'en' ? 'voiceEn' : 'voice';
                if (e.target.value === RECORDED[this.announceLang].option) {
                    this.settings[slot] = e.target.value;
                    this.saveSettings();
                    this.loadVoices(); // also works out the fallback voice
                    return;
                }
                this.recorded = false;
                this.updateRecordedNote();
                const helper = HELPER_VOICES.find(h => h.option === e.target.value);
                this.helperVoice = helper ? helper.id : null;
                if (helper) {
                    this.settings[slot] = helper.option;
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
        this.checkHelper();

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

    async checkHelper() {
        // The online voice helper only exists with server.py, never in the offline build
        if (OFFLINE_BUILD || location.protocol === 'file:') {
            this.helperAvailable = false;
            return;
        }
        try {
            const res = await fetch('tts/health', { cache: 'no-store' });
            this.helperAvailable = res.ok;
        } catch (e) {
            this.helperAvailable = false;
        }
        if (this.helperAvailable) {
            this.loadVoices();
        }
    }

    updateYasminInstallPrompt(systemHasYasmin, helperHasVoices) {
        const prompt = document.getElementById('yasmin-install');
        const status = document.getElementById('yasmin-status');
        const windowsOnly = document.getElementById('yasmin-windows-only');
        const isWindows = /Windows/i.test(navigator.userAgent);

        // Offline build: no Yasmin/Osman panel, show the offline voice help instead
        const yasminPanel = document.getElementById('yasmin-panel');
        const offlinePanel = document.getElementById('offline-voice-panel');
        if (yasminPanel) yasminPanel.hidden = OFFLINE_BUILD;
        const installPanel = document.getElementById('install-panel');
        if (installPanel) installPanel.hidden = OFFLINE_BUILD;
        if (offlinePanel) offlinePanel.hidden = !OFFLINE_BUILD;
        if (OFFLINE_BUILD) return;

        // Offer the Windows installer when Windows has no Yasmin voice
        if (prompt) prompt.hidden = !isWindows || systemHasYasmin || helperHasVoices;
        if (windowsOnly) windowsOnly.hidden = isWindows;
        if (status) {
            status.hidden = !(systemHasYasmin || helperHasVoices);
            status.textContent = t(systemHasYasmin ? 'yasminInstalled' : 'yasminViaHelper');
        }
    }

    // Something can be spoken: recordings, the helper or a browser voice
    canSpeak() {
        return this.recorded || !!this.speechSynthesis || this.helperAvailable;
    }

    // Settings page: what the recorded voice can say, and who says the rest
    updateRecordedNote() {
        const note = document.getElementById('recorded-voice-note');
        if (!note) return;
        document.dispatchEvent(new Event('recordedvoicechange')); // the room list shows it too
        note.hidden = !this.recorded;
        if (!this.recorded) return;
        const helper = HELPER_VOICES.find(h => h.id === this.helperVoice);
        const browser = this.voices[this.selectedVoiceIndex];
        const voice = helper ? t(helper.labelKey) : browser ? `${browser.name} (${browser.lang})` : '';
        note.textContent = voice ? t('recordedNote', { voice }) : t('recordedNoteNoVoice');
    }

    loadVoices() {
        // The list itself only exists on the settings page; the queue page
        // still works out which voice to use from the saved choice.
        const voiceSelect = document.getElementById('voice-select');
        this.voices = this.speechSynthesis ? this.speechSynthesis.getVoices() : [];

        const systemIndexOf = (h) => this.voices.findIndex(v => v.name.includes(h.match));
        const systemHasYasmin = systemIndexOf(HELPER_VOICES[0]) !== -1;
        // Helper voices are only listed when Windows doesn't already have them
        const helperVoices = this.helperAvailable
            ? HELPER_VOICES.filter(h => systemIndexOf(h) === -1) : [];
        this.updateYasminInstallPrompt(systemHasYasmin, helperVoices.length > 0);

        this.recorded = false;
        this.updateRecordedNote();

        const lang = this.announceLang;
        const langOf = (v) => v.lang.toLowerCase().replace('_', '-');
        // Online (network) voices can't speak without internet, so hide them then
        const usable = (v) => v.localService !== false || navigator.onLine !== false;
        const offered = lang === 'ms' ? helperVoices : [];
        // Voices installed on this computer first, then online ones
        const byLocal = (a, b) => (this.voices[b].localService !== false) - (this.voices[a].localService !== false);
        const pick = (code) => {
            const found = [];
            this.voices.forEach((v, i) => { if (langOf(v).startsWith(code) && usable(v)) found.push(i); });
            return found.sort(byLocal);
        };
        let matching = pick(lang);

        // Malay: Indonesian is the closest fallback when no Malay voice is installed
        let usingIndonesian = false;
        if (lang === 'ms' && matching.length === 0 && offered.length === 0) {
            const id = pick('id');
            if (id.length > 0) { matching = id; usingIndonesian = true; }
        }

        // Offline build: say which Malay voice was found
        const offlineStatus = document.getElementById('offline-voice-status');
        if (offlineStatus) {
            const malay = pick('ms');
            offlineStatus.classList.toggle('is-missing', malay.length === 0);
            offlineStatus.textContent = malay.length
                ? t('offlineVoiceFound', { name: this.voices[malay[0]].name })
                : t('offlineVoiceMissing');
        }

        // No voice speaks this language: list everything and warn
        const mismatch = matching.length === 0 && offered.length === 0;
        const note = document.getElementById('voice-lang-note');
        if (note) {
            note.hidden = !(mismatch || usingIndonesian);
            note.textContent = mismatch
                ? t('noVoiceForLang', { lang: t(lang === 'en' ? 'langNameEn' : 'langNameMs') })
                : usingIndonesian ? t('usingIndonesianVoice') : '';
        }
        const listed = mismatch ? this.voices.map((v, i) => i).filter(i => usable(this.voices[i])) : matching;

        if (voiceSelect) {
            voiceSelect.innerHTML = '';
            voiceSelect.disabled = false;

            const recording = document.createElement('option');
            recording.value = RECORDED[lang].option;
            recording.textContent = `\u2605 ${t(RECORDED[lang].labelKey)}`;
            voiceSelect.appendChild(recording);
            offered.forEach((h) => {
                const option = document.createElement('option');
                option.value = h.option;
                option.textContent = `\u2605 ${t(h.labelKey)} \u2013 ${t('recommended')}`;
                voiceSelect.appendChild(option);
            });
            listed.forEach((i) => {
                const v = this.voices[i];
                const option = document.createElement('option');
                option.value = i;
                option.textContent = `${v.name} (${v.lang})${v.localService === false ? ' \u00b7 ' + t('onlineTag') : ''}`;
                if (isMalayNeural(v.name)) option.textContent = `\u2605 ${option.textContent} \u2013 ${t('recommended')}`;
                voiceSelect.appendChild(option);
            });
        }

        // Best browser voice (also the fallback if the helper fails)
        // (Yasmin, then Osman, when Windows has them installed)
        const systemMalay = lang === 'ms'
            ? HELPER_VOICES.map(systemIndexOf).find(i => i !== -1) : undefined;
        let browserIndex = systemMalay !== undefined ? systemMalay
                         : matching.length > 0 ? matching[0]
                         : (this.voices.length > 0 ? 0 : -1);

        // The voice the user picked last time for this language, if it's still available
        let saved = lang === 'en' ? this.settings.voiceEn : this.settings.voice;
        if (saved === LEGACY_YASMIN_OPTION) saved = HELPER_VOICES[0].option;
        const savedHelper = HELPER_VOICES.find(h => h.option === saved);
        let helper = null;
        if (savedHelper) {
            if (offered.includes(savedHelper)) helper = savedHelper;
            else if (systemIndexOf(savedHelper) !== -1) browserIndex = systemIndexOf(savedHelper);
        } else if (saved) {
            const savedIndex = this.voices.findIndex(v => this.voiceKey(v) === saved);
            if (savedIndex !== -1) browserIndex = savedIndex;
            else helper = offered[0] || null;
        } else {
            helper = offered[0] || null;
        }
        // Recordings: when chosen, when nothing was chosen yet, or when there is no other voice
        this.recorded = !saved || saved === RECORDED[lang].option || (!helper && browserIndex === -1);
        this.helperVoice = helper ? helper.id : null;

        this.selectedVoiceIndex = browserIndex;
        if (this.recorded) {
            this.loadClips();
            if (note) note.hidden = true; // the recorded voice note names the fallback voice
        }
        this.updateRecordedNote();
        if (voiceSelect) {
            voiceSelect.value = this.recorded ? RECORDED[lang].option
                : helper ? helper.option : String(browserIndex);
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
        this.announcing = on;
        const card = document.getElementById('currently-calling');
        if (card) card.classList.toggle('speaking', on);
        // Stopping one voice to start another is not the end of the call
        if (!on && this.onQuiet) queueMicrotask(() => { if (!this.announcing && this.onQuiet) this.onQuiet(); });
    }

    // Resolves when the call that starts now has been spoken
    whenQuiet() {
        return new Promise(resolve => {
            const done = () => {
                clearTimeout(timer);
                this.onQuiet = null;
                resolve();
            };
            const timer = setTimeout(done, VOICE_WAIT_MAX); // some voices never report the end
            this.onQuiet = done;
        });
    }

    // `phrases` are the recorded clips for the same sentence, or null.
    // `backup` are clips for part of it, if the online voice fails.
    speak(text, phrases = null, backup = phrases) {
        this.stopSpeech();
        this.announcing = true; // some voices take a moment to start

        if (this.recorded && phrases) {
            this.speakRecorded(phrases, () => this.speakVoice(text, backup));
            return;
        }
        this.speakVoice(text, backup);
    }

    speakVoice(text, backup) {
        this.announcing = true;
        if (this.helperVoice && this.helperAvailable) {
            this.speakHelper(text, this.helperVoice, backup);
            return;
        }

        this.speakBrowser(text);
    }

    // Load every clip up front so there are no gaps between words. Plain audio
    // elements, because the installed copy runs from file:// where fetch is blocked.
    loadClips() {
        const { digits, go, places } = RECORDED[this.announceLang];
        const names = [...digits, go, ...Object.values(places)];
        for (const name of names) {
            if (this.recordedClips[name]) continue;
            const audio = new Audio(`assets/${name}.mp3`);
            audio.preload = 'auto';
            this.recordedClips[name] = audio;
        }
    }

    // `onFail` runs if a clip can't be played
    async speakRecorded(phrases, onFail) {
        const run = this.recordedRun;
        const stopped = () => run !== this.recordedRun;
        try {
            this.setSpeaking(true);
            for (const [i, phrase] of phrases.entries()) {
                if (i > 0) await new Promise(resolve => setTimeout(resolve, RECORDED_PAUSE));
                for (const name of phrase) {
                    if (stopped()) return;
                    await this.playClip(this.recordedClips[name]);
                }
            }
            if (!stopped()) this.setSpeaking(false);
        } catch (e) {
            if (stopped()) return; // stopped on purpose, or replaced by a newer call
            console.warn('Recorded voice failed, using another voice instead:', e);
            this.setSpeaking(false);
            onFail();
        }
    }

    playClip(audio) {
        return new Promise((resolve, reject) => {
            audio.onended = resolve;
            audio.onerror = () => reject(audio.error);
            audio.currentTime = 0;
            audio.volume = this.volume;
            audio.playbackRate = this.rate;
            this.recordedAudio = audio;
            audio.play().catch(reject);
        });
    }

    async speakHelper(text, voice, backup) {
        const run = this.recordedRun;
        const stopped = () => run !== this.recordedRun;
        const limit = new AbortController();
        const timer = setTimeout(() => limit.abort(), ONLINE_VOICE_LIMIT);
        try {
            const url = `tts?text=${encodeURIComponent(text)}&rate=${this.rate}&voice=${voice}`;
            const res = await fetch(url, { cache: 'no-store', signal: limit.signal });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const blob = await res.blob();
            clearTimeout(timer);
            if (stopped()) return;

            const audio = new Audio(URL.createObjectURL(blob));
            audio.volume = this.volume;
            audio.onplay = () => this.setSpeaking(true);
            audio.onended = () => {
                this.setSpeaking(false);
                URL.revokeObjectURL(audio.src);
            };
            this.helperAudio = audio;
            await audio.play();
        } catch (e) {
            clearTimeout(timer);
            if (stopped()) return; // stopped on purpose, or replaced by a newer call
            console.warn(`${voice} voice failed or was too slow, using a backup:`, e);
            // Osman often answers when Yasmin is slow, and can say names too
            if (voice === 'yasmin') this.speakHelper(text, 'osman', backup);
            else this.speakBackup(text, backup);
        }
    }

    // No online voice answered: an installed Malay voice, then Indonesian,
    // then the recordings, and only then a voice in another language.
    speakBackup(text, backup) {
        const find = (code) => {
            const matches = this.voices.filter(v => v.lang.toLowerCase().startsWith(code)
                && (v.localService !== false || navigator.onLine !== false));
            return this.voices.indexOf(matches.find(v => v.localService !== false) || matches[0]);
        };
        const malay = find('ms');
        const index = malay !== -1 ? malay : find('id');
        if (index !== -1) {
            this.speakBrowser(text, index);
        } else if (backup) {
            this.loadClips();
            this.speakRecorded(backup, () => this.speakBrowser(text));
        } else {
            this.speakBrowser(text);
        }
    }

    speakBrowser(text, index = this.selectedVoiceIndex) {
        this.announcing = true;
        if (!this.speechSynthesis) {
            console.warn('Speech synthesis not available');
            this.setSpeaking(false);
            return;
        }

        if (index < 0 || index >= this.voices.length) {
            console.error('Invalid voice selection');
            this.setSpeaking(false);
            return;
        }

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.voice = this.voices[index];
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
        if (this.helperAudio) {
            this.helperAudio.pause();
            this.helperAudio = null;
        }
        this.recordedRun++;
        if (this.recordedAudio) {
            this.recordedAudio.pause();
            this.recordedAudio = null;
        }
        this.setSpeaking(false);
    }

    callPatient(patientName, counterName, ticket = null) {
        this.playChime();
        this.announcing = true;

        setTimeout(() => {
            if (!this.canSpeak()) {
                console.warn('Voice announcement skipped - speech not supported');
                this.setSpeaking(false);
                return;
            }

            const who = spokenPatient(patientName, ticket, this.announceLang);
            const where = useRoom() ? roomInLanguage(counterName, this.announceLang).toLocaleLowerCase() : '';
            // Without a room the voice says only who is called. Recalls sound the
            // same as the first call; the call count is kept on screen.
            const go = this.announceLang === 'en' ? 'please go to' : 'sila ke';
            this.speak(where ? `${who}, ${go} ${where}.` : `${who}.`,
                recordedCall(patientName, ticket, where, this.announceLang),
                recordedBackup(patientName, ticket, where, this.announceLang));
        }, 500);
    }

    testVoice() {
        this.playChime();
        setTimeout(() => {
            const { digits, go, places } = RECORDED[this.announceLang];
            if (!this.canSpeak()) {
                alert(t('voiceUnsupported'));
                return;
            }
            this.speak(this.announceLang === 'en'
                ? 'This is a voice test. One, two, three.'
                : 'Ini adalah percubaan suara. Cubaan satu, dua, tiga.',
                [digits.slice(0, 4), [go, places.room, digits[1]]]);
        }, 500);
    }
}

// ============================================
// APPLICATION INITIALIZATION
// ============================================
initDisplaySettings();
const isSettingsPage = document.body.dataset.page === 'settings';
const isSpeakerPage = document.body.dataset.page === 'speaker';
const queueManager = isSettingsPage || isSpeakerPage ? null
    : SHARED ? new SharedQueueManager() : new QueueManager();
const speechEngine = new SpeechEngine();

// How patients are called and shown (Settings -> Display)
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
    shareSettings('display', patch);
}

// Shared queue: send changed settings to the host PC, for every PC. Only the
// settings page changes them; sliders send many changes, so wait for a pause.
const unsent = {};
let unsentTimer;
function shareSettings(kind, patch) {
    if (!SHARED || document.body.dataset.page !== 'settings' || !sharedLink.state) return;
    unsent[kind] = { ...unsent[kind], ...patch };
    clearTimeout(unsentTimer);
    unsentTimer = setTimeout(sendSettings, 300);
}

async function sendSettings() {
    clearTimeout(unsentTimer);
    if (!unsent.display && !unsent.voice) return;
    const patch = { ...unsent };
    delete unsent.display;
    delete unsent.voice;
    try {
        await sharedLink.post('settings', patch);
        document.getElementById('shared-banner').hidden = true;
    } catch (e) {
        document.getElementById('shared-banner').hidden = false;
    }
}

// How patients are called: 'name', 'number' or 'mix' (number, then name).
// display.js applies the same rules.
function callMode() {
    const { callMode: mode } = readDisplaySettings();
    return ['name', 'number', 'mix'].includes(mode) ? mode : 'number';
}

// New installs start with number only and no room. A computer that was already
// in use before these choices existed keeps calling the way it did.
function initDisplaySettings() {
    const d = readDisplaySettings();
    if (d.callMode && typeof d.useRoom === 'boolean') return;

    let inUse = false;
    try {
        inUse = ['clinicDisplaySettings', 'clinicQueue', 'clinicLastRoom']
            .some(key => localStorage.getItem(key) !== null);
    } catch (e) { /* storage unavailable */ }

    const oldMode = d.showQueueNumber && (d.callByNumber || d.useName === false) ? 'number' : 'name';
    writeDisplaySettings({
        callMode: d.callMode || (inUse ? oldMode : 'number'),
        useRoom: typeof d.useRoom === 'boolean' ? d.useRoom : inUse
    });
}

// Name only can still show a number on screen; the other two always use it
function showQueueNumber() {
    return callMode() !== 'name' || !!readDisplaySettings().showQueueNumber;
}

function useName() {
    return callMode() !== 'number';
}

function useRoom() {
    return readDisplaySettings().useRoom === true;
}

// Seconds to wait after a call, 0 = off
function cooldownSeconds() {
    const { cooldown } = readDisplaySettings();
    return Number.isInteger(cooldown) && cooldown >= 0 && cooldown <= COOLDOWN_MAX ? cooldown : COOLDOWN_DEFAULT;
}

// Rooms staff choose from, in the announcement language; empty = they type the room
function roomList() {
    const { rooms } = readDisplaySettings();
    if (!Array.isArray(rooms)) return [];
    const lang = announceLanguage();
    return [...new Set(rooms.filter(r => typeof r === 'string' && r).map(r => roomInLanguage(r, lang)))];
}

function cleanRoom(text) {
    return text.trim().replace(/\s+/g, ' ').toLocaleUpperCase();
}

// What staff see for a patient: the name, or the number when there is no name
function patientLabel(p) {
    return useName() && p.name ? p.name : `#${formatTicket(p.ticket)}`;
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

// Who the voice calls. Capitals are for the screen only: some voices spell out
// ALL-CAPS words. A patient saved without a name is called by number.
function spokenPatient(name, ticket, lang) {
    const mode = callMode();
    const parts = [];
    if (ticket && (mode !== 'name' || !name)) parts.push(spokenTicket(ticket, lang));
    if (name && mode !== 'number') parts.push(name.toLocaleLowerCase());
    return parts.join(', ');
}

document.addEventListener('DOMContentLoaded', () => {
    if (isSpeakerPage) {
        initSpeakerPage();
        return;
    }
    applyTheme();
    applyMotion();
    applyLanguage();
    checkBrowserCompatibility();
    speechEngine.loadVoices(); // rebuild voice list text in the chosen language

    if (isSettingsPage) {
        initSettingsPage();
    } else {
        initQueuePage();
    }

    // Web app manifest (skipped on file://, where Chrome blocks it)
    if (location.protocol !== 'file:' && !document.querySelector('link[rel="manifest"]')) {
        const m = document.createElement('link');
        m.rel = 'manifest';
        m.href = 'manifest.json';
        document.head.appendChild(m);
    }

    // Service worker (relative path so it also works on GitHub Pages)
    // (not on file://, where it can't run and isn't needed offline)
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('sw.js').catch(error => {
                console.log('ServiceWorker registration failed:', error);
            });
        });
    }
});

// Inside the patient display: passes the state on to it, and speaks once the
// browser allows sound (a click on the display, or the installed shortcut)
function initSpeakerPage() {
    let voiceSettings = '';
    sharedLink.onChange((state, connected) => {
        window.parent.postMessage({ state, connected, sound: sharedLink.role === 'speaker' }, location.origin);
        const now = JSON.stringify(state && state.settings.voice);
        if (now !== voiceSettings) {
            voiceSettings = now;
            speechEngine.reloadSettings();
        }
        announcer.run();
    });
    sharedLink.start('display');

    const context = new AudioContext();
    const allowed = () => {
        if (!IS_HOST || context.state !== 'running' || sharedLink.role === 'speaker') return;
        sharedLink.role = 'speaker';
        sharedLink.open();
    };
    context.addEventListener('statechange', allowed);
    context.resume();
    allowed();
    window.addEventListener('message', (e) => {
        if (e.source === window.parent && e.data === 'sound-on') context.resume();
    });
}

// Shared queue: settings come from the host PC and apply to every PC
async function initSharedSettings() {
    for (const [id, key] of [['cooldown-hint', 'cooldownHintShared'], ['reset-hint', 'resetDataHintShared']]) {
        const hint = document.getElementById(id);
        hint.dataset.i18n = key;
        hint.textContent = t(key);
    }
    window.addEventListener('pagehide', sendSettings);
    const saved = () => localStorage.getItem('clinicDisplaySettings') + localStorage.getItem('clinicVoiceSettings');
    try {
        const before = saved();
        await sharedLink.load();
        if (saved() !== before) {
            window.location.reload(); // draw the page again with the host PC's settings
            return;
        }
        const { addresses } = await (await fetch('api/info', { cache: 'no-store' })).json();
        const label = document.getElementById('shared-address');
        label.dataset.i18n = addresses.length ? 'sharedAddress' : 'sharedNoAddress';
        label.textContent = t(label.dataset.i18n);
        document.getElementById('shared-addresses').replaceChildren(...addresses.map(address => {
            const li = document.createElement('li');
            const text = document.createElement('span');
            const copy = document.createElement('button');
            text.textContent = address;
            copy.type = 'button';
            copy.className = 'btn btn-secondary';
            copy.textContent = t('copyAddress');
            copy.addEventListener('click', async () => {
                try {
                    await navigator.clipboard.writeText(address);
                    copy.textContent = t('copiedAddress');
                    setTimeout(() => { copy.textContent = t('copyAddress'); }, 2000);
                } catch (e) {
                    window.getSelection().selectAllChildren(text); // ready for Ctrl+C
                }
            });
            li.append(text, copy);
            return li;
        }));
    } catch (e) {
        document.getElementById('shared-banner').hidden = false;
    }
}

// Installer build: is there a newer version on GitHub? Staff decide when to
// install it. Nothing about the clinic is sent.
const LATEST_RELEASE = 'https://api.github.com/repos/spd3ictpro/clinic-announcer-system/releases/latest';
async function checkForUpdate() {
    const { version } = window.CLINIC_CONFIG || {};
    if (!version) return;
    const show = (id, key, vars) => {
        const el = document.getElementById(id);
        el.textContent = t(key, vars);
    };
    document.getElementById('update-panel').hidden = false;
    show('update-status', 'updateChecking', { v: version });
    try {
        const res = await fetch(LATEST_RELEASE, { signal: AbortSignal.timeout(8000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const latest = String((await res.json()).tag_name).replace(/^v/, '');
        if (!/^\d+\.\d+\.\d+$/.test(latest)) throw new Error('No version');
        const newer = latest.localeCompare(version, 'en', { numeric: true }) > 0;
        show('update-status', newer ? 'updateAvailable' : 'updateLatest', { n: latest, v: version });
        show('update-how', SHARED ? 'updateHowShared' : 'updateHow');
        document.getElementById('update-how').hidden = !newer;
        document.getElementById('update-more').hidden = !newer;
    } catch (e) {
        show('update-status', 'updateFailed', { v: version });
    }
}

// One part of the settings at a time. The address remembers which (#voice).
function initSettingsTabs() {
    const tabs = [...document.querySelectorAll('#settings-nav [role="tab"]')];
    document.getElementById('tab-staff').hidden = !SHARED;
    const shown = tabs.filter(tab => !tab.hidden);
    const select = (tab) => {
        tabs.forEach(other => {
            const on = other === tab;
            other.setAttribute('aria-selected', String(on));
            other.tabIndex = on ? 0 : -1;
            document.getElementById(other.getAttribute('aria-controls')).hidden = !on;
        });
        if (tab.id === 'tab-log') refreshCallLog();
    };
    const fromAddress = () => select(shown.find(tab => `#${tab.getAttribute('aria-controls')}` === location.hash) || shown[0]);
    const open = (tab) => {
        select(tab);
        history.replaceState(null, '', `#${tab.getAttribute('aria-controls')}`);
    };
    shown.forEach((tab, i) => {
        tab.addEventListener('click', () => open(tab));
        tab.addEventListener('keydown', (e) => {
            const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
            const next = step ? shown[(i + step + shown.length) % shown.length]
                : e.key === 'Home' ? shown[0] : e.key === 'End' ? shown[shown.length - 1] : null;
            if (!next) return;
            e.preventDefault();
            open(next);
            next.focus();
        });
    });
    window.addEventListener('hashchange', fromAddress);
    fromAddress();
}

// Settings > Call log
const logView = { days: [], day: '', entries: [] };

async function refreshCallLog() {
    let problem = '';
    try {
        Object.assign(logView, await callLog.read(document.getElementById('log-day').value));
    } catch (e) {
        console.warn('Failed to read the call log:', e);
        Object.assign(logView, { days: [], day: '', entries: [] });
        problem = 'logFailed';
    }
    const daySelect = document.getElementById('log-day');
    daySelect.replaceChildren(...logView.days.map(day => new Option(
        new Date(`${day}T00:00`).toLocaleDateString(timeLocale(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }), day)));
    daySelect.value = logView.day;
    renderCallLog(problem);
}

function renderCallLog(problem = '') {
    const words = document.getElementById('log-search').value.toLocaleUpperCase().split(/\s+/).filter(Boolean);
    const rows = logView.entries.map(entry => ({ ...entry, number: entry.ticket ? formatTicket(entry.ticket) : '' }))
        .filter(({ number, name, counter, staff }) => {
            const text = `${number} ${name} ${counter} ${staff}`.toLocaleUpperCase();
            return words.every(word => text.includes(word));
        });
    const withStaff = logView.entries.some(entry => entry.staff);
    const withRoom = logView.entries.some(entry => entry.counter);
    document.querySelector('#log-table .log-staff').hidden = !withStaff;
    document.querySelector('#log-table .log-room').hidden = !withRoom;
    document.querySelector('#log-table tbody').innerHTML = rows.map(({ at, event, number, name, counter, staff }) => `
        <tr${event === 'missed' ? ' class="is-missed"' : ''}>
            <td>${escapeHtml(new Date(at).toLocaleTimeString('en-GB'))}</td>
            <td>${escapeHtml(t(`log${event[0].toUpperCase()}${event.slice(1)}`))}</td>
            <td>${escapeHtml([number, name].filter(Boolean).join(' '))}</td>
            ${withRoom ? `<td>${escapeHtml(counter)}</td>` : ''}
            ${withStaff ? `<td>${escapeHtml(staff)}</td>` : ''}
        </tr>`).join('');
    document.getElementById('log-table').hidden = !rows.length;
    document.getElementById('log-status').textContent = problem ? t(problem)
        : rows.length ? '' : t(logView.entries.length ? 'logNoMatch' : 'logEmpty');
    document.getElementById('log-filter').hidden = document.getElementById('log-clear-row').hidden = !logView.entries.length;
}

function initCallLog() {
    document.getElementById('log-day').addEventListener('change', refreshCallLog);
    document.getElementById('log-search').addEventListener('input', () => renderCallLog());
    document.getElementById('clear-log').addEventListener('click', async () => {
        if (!window.confirm(t('logClearConfirm'))) return;
        try {
            await callLog.clear();
        } catch (e) {
            document.getElementById('log-status').textContent = t(SHARED ? 'notConnected' : 'logFailed');
            return;
        }
        document.getElementById('log-search').value = '';
        refreshCallLog();
    });
    // Back from the queue page or another program: show what was added
    window.addEventListener('focus', () => {
        if (!document.getElementById('log').hidden) refreshCallLog();
    });
}

function initSettingsPage() {
    if (!IS_HOST) {
        document.querySelectorAll('.settings-page > *').forEach(part => { part.hidden = part.id !== 'host-only'; });
        return;
    }
    initCallLog();
    initSettingsTabs();
    checkForUpdate();
    if (SHARED) initSharedSettings();
    // Language and theme are changed from the gear menu on the queue page.
    const resetBtn = document.getElementById('reset-data');
    if (resetBtn) {
        resetBtn.addEventListener('click', async () => {
            if (!window.confirm(t(SHARED ? 'resetConfirmShared' : 'resetConfirm'))) return;
            if (SHARED) {
                const status = document.getElementById('reset-status');
                try {
                    await sharedLink.post('reset', {});
                    status.textContent = t('resetDone');
                } catch (e) {
                    status.textContent = t('notConnected');
                }
                return;
            }
            try { localStorage.removeItem('clinicQueue'); } catch (e) { /* ignore */ }
            callLog.add('reset');
            document.getElementById('reset-status').textContent = t('resetDone');
        });
    }
    const modeInputs = document.querySelectorAll('input[name="call-mode"]');
    const numberToggle = document.getElementById('queue-number-toggle');
    const roomToggle = document.getElementById('use-room-toggle');
    const sync = () => {
        const mode = callMode();
        modeInputs.forEach(input => { input.checked = input.value === mode; });
        document.getElementById('mode-hint').textContent = t({ number: 'modeNumberHint', name: 'modeNameHint', mix: 'modeMixHint' }[mode]);
        // Only a choice in "Name only": the other two always use the number
        document.getElementById('queue-number-row').hidden = mode !== 'name';
        numberToggle.setAttribute('aria-checked', String(showQueueNumber()));
        roomToggle.setAttribute('aria-checked', String(useRoom()));
        document.getElementById('room-list-row').hidden = !useRoom();
        renderRooms();
    };

    // Pick a room the recordings can say and give it a number, or type another name
    const roomType = document.getElementById('room-type');
    const roomNumber = document.getElementById('room-number');
    const roomInput = document.getElementById('room-name');
    const otherRoom = roomType.options[0];
    const renderRoomTypes = () => {
        const chosen = Math.max(roomType.selectedIndex, 0);
        roomType.replaceChildren(...ROOM_CHOICES.map(choice => {
            const room = roomInLanguage(choice, announceLanguage()).toLowerCase();
            return new Option(room.replace(/\b[a-z]/g, c => c.toUpperCase()), room);
        }), otherRoom);
        roomType.selectedIndex = chosen;
    };
    renderRoomTypes();
    roomType.selectedIndex = 0;
    const roomField = () => roomType.value ? roomNumber : roomInput;
    roomType.addEventListener('change', () => {
        roomNumber.hidden = !roomType.value;
        roomInput.hidden = !!roomType.value;
        roomStatus.textContent = '';
        roomField().focus();
    });
    const roomStatus = document.getElementById('room-status');
    const roomListEl = document.getElementById('room-list');
    const renderRooms = () => {
        // Which voice says a room only differs when calls use the recordings
        const showVoice = speechEngine.recorded && callMode() === 'number';
        roomListEl.innerHTML = roomList().map(room => {
            const recorded = !!recordedRoom(room, speechEngine.announceLang);
            return `
            <li class="room-item" data-room="${escapeHtml(room)}">
                <span class="room-item-name">${escapeHtml(room)}</span>
                ${showVoice && !recorded ? `<span class="room-voice">${escapeHtml(t('roomOtherVoice'))}</span>` : ''}
                <button type="button" class="room-remove" title="${escapeHtml(t('removeRoom', { room }))}" aria-label="${escapeHtml(t('removeRoom', { room }))}">
                    <i class="fas fa-xmark" aria-hidden="true"></i>
                </button>
            </li>`;
        }).join('');
    };
    const clearRoomError = () => {
        roomStatus.textContent = '';
        [roomNumber, roomInput].forEach(field => {
            field.classList.remove('input-error');
            field.removeAttribute('aria-invalid');
        });
    };
    roomType.addEventListener('change', clearRoomError);
    const addRoom = () => {
        const room = cleanRoom(roomType.value ? `${roomType.value} ${roomNumber.value}` : roomInput.value);
        const rooms = roomList();
        const problem = !/[\p{L}\p{N}]/u.test(room) ? t('roomNeedName') : rooms.includes(room) ? t('roomExists', { room }) : '';
        roomStatus.textContent = problem;
        roomField().classList.toggle('input-error', !!problem);
        roomField().setAttribute('aria-invalid', String(!!problem));
        roomField().focus();
        if (problem) return;
        writeDisplaySettings({ rooms: [...rooms, room] });
        roomField().value = '';
        renderRooms();
    };
    document.getElementById('add-room').addEventListener('click', addRoom);
    roomNumber.addEventListener('input', () => { roomNumber.value = roomNumber.value.replace(/\D/g, ''); });
    [roomNumber, roomInput].forEach(field => {
        field.addEventListener('keydown', (e) => { if (e.key === 'Enter') addRoom(); });
        field.addEventListener('input', clearRoomError);
    });
    roomListEl.addEventListener('click', (e) => {
        if (!e.target.closest('.room-remove')) return;
        const { room } = e.target.closest('.room-item').dataset;
        writeDisplaySettings({ rooms: roomList().filter(r => r !== room) });
        renderRooms();
        roomField().focus();
    });
    document.addEventListener('recordedvoicechange', () => {
        renderRooms();
        renderRoomTypes();
        applyPlaceholders();
    });
    sync();
    modeInputs.forEach(input => input.addEventListener('change', () => {
        writeDisplaySettings({ callMode: input.value });
        sync();
    }));
    numberToggle.addEventListener('click', () => {
        writeDisplaySettings({ callMode: 'name', showQueueNumber: !showQueueNumber() });
        sync();
    });
    roomToggle.addEventListener('click', () => {
        writeDisplaySettings({ useRoom: !useRoom() });
        sync();
    });

    const clinicInput = document.getElementById('clinic-name');
    clinicInput.value = readDisplaySettings().clinicName || '';
    clinicInput.addEventListener('input', () => writeDisplaySettings({ clinicName: clinicInput.value.trim() }));

    // Saved while typing; an empty field goes back to the saved value on leaving
    const cooldownInput = document.getElementById('call-cooldown');
    cooldownInput.value = cooldownSeconds();
    cooldownInput.addEventListener('input', () => {
        const digits = cooldownInput.value.replace(/\D/g, '').slice(0, 2);
        cooldownInput.value = digits && Math.min(+digits, COOLDOWN_MAX);
        if (digits) writeDisplaySettings({ cooldown: +cooldownInput.value });
    });
    cooldownInput.addEventListener('blur', () => { cooldownInput.value = cooldownSeconds(); });
}

function initClock() {
    const timeEl = document.getElementById('clock-time');
    const dateEl = document.getElementById('clock-date');
    const tick = () => {
        const locale = timeLocale();
        const now = new Date();
        timeEl.textContent = clockTime(now);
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
    const motionSwitch = document.getElementById('menu-motion');
    const langButtons = panel.querySelectorAll('[data-lang]');

    const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';
    const moves = () => document.documentElement.getAttribute('data-motion') === 'on';
    const sync = () => {
        darkSwitch.setAttribute('aria-checked', String(isDark()));
        motionSwitch.setAttribute('aria-checked', String(moves()));
        langButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === currentLang)));
    };
    const open = () => { sync(); panel.hidden = false; toggle.setAttribute('aria-expanded', 'true'); };
    const close = (returnFocus) => {
        panel.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        if (returnFocus) toggle.focus();
    };

    toggle.addEventListener('click', () => { panel.hidden ? open() : close(false); });

    document.getElementById('menu-display').addEventListener('click', () => {
        close(false);
        document.getElementById('open-display').click();
    });

    darkSwitch.addEventListener('click', () => {
        try { localStorage.setItem(THEME_KEY, isDark() ? 'light' : 'dark'); } catch (e) { /* ignore */ }
        applyTheme();
        sync();
    });

    motionSwitch.addEventListener('click', () => {
        try { localStorage.setItem(MOTION_KEY, moves() ? 'off' : 'on'); } catch (e) { /* ignore */ }
        applyMotion();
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

// Shared queue: who is using this PC, and at which counter. `room` reads and
// changes the locked room next to the queue number.
function initStaffName(room) {
    const dialog = document.getElementById('staff-dialog');
    const input = document.getElementById('staff-name');
    const error = document.getElementById('staff-error');
    const row = document.getElementById('menu-staff');
    const showName = () => {
        document.getElementById('menu-staff-name').textContent = sharedLink.staff();
        document.getElementById('menu-staff-counter').textContent = (useRoom() && room.locked()) || '';
    };

    // The counter: from the room list in Settings, or typed when there is no list
    const NO_COUNTER = '*';
    const rooms = roomList();
    let counter = document.getElementById('staff-counter');
    document.getElementById('staff-counter-field').hidden = !useRoom();
    if (rooms.length > 0) {
        const select = document.createElement('select');
        select.id = counter.id;
        select.required = useRoom();
        select.setAttribute('aria-describedby', 'staff-counter-hint');
        const option = (key, value) => {
            const el = new Option(t(key), value);
            el.dataset.i18n = key;
            return el;
        };
        select.append(option('staffCounterChoose', ''), ...rooms.map(name => new Option(name, name)),
            option('staffCounterNone', NO_COUNTER));
        counter.replaceWith(select);
        counter = select;
    }

    const clearProblem = () => {
        error.textContent = '';
        [input, counter].forEach(field => {
            field.classList.remove('input-error');
            field.removeAttribute('aria-invalid');
        });
    };
    [input, counter].forEach(field => field.addEventListener('input', clearProblem));

    const ask = () => {
        clearProblem();
        input.value = sharedLink.staff();
        const none = rooms.length > 0 && room.declined() ? NO_COUNTER : '';
        counter.value = room.locked() || none;
        dialog.showModal();
        input.select();
    };

    row.hidden = false;
    row.addEventListener('click', ask);
    // The host PC may only be there for the settings and the display
    document.getElementById('staff-settings').hidden = !IS_HOST;
    // A name is needed before anything can be called
    dialog.addEventListener('cancel', (e) => { if (!sharedLink.staff()) e.preventDefault(); });
    dialog.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = input.value.trim().replace(/\s+/g, ' ').toLocaleUpperCase();
        const online = sharedLink.state ? sharedLink.state.online : [];
        const problem = !/\p{L}/u.test(name) ? [input, name ? 'nameLetters' : 'staffNeedName']
            : online.some(o => o.staff === name && o.pc !== sharedLink.pc) ? [input, 'staffInUse']
            : useRoom() && rooms.length > 0 && !counter.value ? [counter, 'staffNeedCounter'] : null;
        clearProblem();
        if (problem) {
            const [field, message] = problem;
            field.classList.add('input-error');
            field.setAttribute('aria-invalid', 'true');
            error.textContent = t(message);
            field.focus();
            return;
        }
        sharedLink.setStaff(name);
        if (useRoom()) room.set(counter.value === NO_COUNTER ? '' : cleanRoom(counter.value));
        showName();
        dialog.close();
        document.getElementById(showQueueNumber() ? 'queue-number' : 'patient-name').focus();
    });
    showName();
    document.addEventListener('roomlockchange', showName);
    // Also when rooms were switched on, or this counter was removed, in Settings
    if (!sharedLink.staff() || (useRoom() && !room.locked() && !room.declined())) ask();
}

function initQueuePage() {
    // Data cleared from Settings in another tab: reload so nothing stale gets saved back
    // Same when Settings adds or removes a field on this page, or changes the announcement language
    const fieldsInUse = () => JSON.stringify([showQueueNumber(), useName(), useRoom(), useRoom() && roomList(), announceLanguage()]);
    const fieldsAtLoad = fieldsInUse();
    window.addEventListener('storage', (e) => {
        if (e.key === 'clinicQueue' && e.newValue === null) window.location.reload();
        if (['clinicDisplaySettings', 'clinicVoiceSettings'].includes(e.key) && fieldsInUse() !== fieldsAtLoad) window.location.reload();
    });

    document.getElementById('menu-settings').hidden = !IS_HOST;
    if (SHARED) {
        sharedLink.onChange((state, connected) => {
            // After an update, wait until staff have finished typing
            const typing = document.getElementById('staff-dialog').open
                || ['queue-number', 'patient-name'].some(id => document.getElementById(id).value);
            if (fieldsInUse() !== fieldsAtLoad || (connected && sharedLink.outdated() && !typing)) window.location.reload();
            else queueManager.show(state, connected);
        });
        sharedLink.start('staff');
    }

    initClock();
    initQuickMenu();

    // Patient display: a second window to drag onto the waiting-area screen
    let displayWindow = null;
    document.getElementById('open-display').addEventListener('click', () => {
        if (displayWindow && !displayWindow.closed) {
            displayWindow.focus();
            return;
        }
        displayWindow = window.open('display.html', 'clinicPatientDisplay', 'popup,width=1280,height=720');
        if (!displayWindow) queueManager.showNotification(t('displayBlocked'), 'error', null, 6000);
    });
    queueManager.bindEvents();
    queueManager.updateUI();
    window.addEventListener('resize', () => queueManager.fitCall());
    if (document.fonts) document.fonts.ready.then(() => queueManager.fitCall());

    // With a room list in Settings, staff choose the room instead of typing it
    const rooms = roomList();
    if (useRoom() && rooms.length > 0) {
        const select = document.createElement('select');
        select.id = 'counter-name';
        select.setAttribute('aria-describedby', 'entry-error');
        select.add(new Option(t('chooseRoom'), ''));
        select.options[0].dataset.i18n = 'chooseRoom';
        rooms.forEach(room => select.add(new Option(room, room)));
        document.getElementById('counter-name').replaceWith(select);
    }

    const nameInput = document.getElementById('patient-name');
    const counterInput = document.getElementById('counter-name');
    const numberInput = document.getElementById('queue-number');

    // The room stays as set (also after a reload) until staff change it
    const ROOM_KEY = 'clinicLastRoom';
    try { counterInput.value = roomInLanguage((localStorage.getItem(ROOM_KEY) || '').toLocaleUpperCase(), announceLanguage()); } catch (e) { /* ignore */ }
    if (counterInput.tagName === 'SELECT' && !counterInput.value) {
        // The last room is no longer listed. With one room there is nothing to choose.
        counterInput.value = rooms.length === 1 ? rooms[0] : '';
    }
    counterInput.addEventListener('input', () => {
        try { localStorage.setItem(ROOM_KEY, counterInput.value.trim()); } catch (e) { /* ignore */ }
    });

    // Queue number field: only when numbers are switched on in Settings
    const numberOn = showQueueNumber();
    const firstInput = numberOn ? numberInput : nameInput;
    if (numberOn) {
        document.querySelector('.field-number').hidden = false;
        document.querySelector('.add-form').classList.add('with-number');
    }
    // A phone opens on the patient, not on a field with the keyboard up
    if (!phoneQuery || !phoneQuery.matches) firstInput.focus();
    if (numberOn) {
        numberInput.addEventListener('input', () => {
            numberInput.value = numberInput.value.replace(/\D/g, '').slice(0, 4);
            delete numberInput.dataset.next;
            queueManager.confirmTicket = null;
            queueManager.clearEntryError(numberInput);
            // A patient who was called before: fill in the name, unless staff typed one
            if (!useName() || (nameInput.value && !nameInput.dataset.filled)) return;
            const known = queueManager.findTicket(+numberInput.value);
            nameInput.value = known ? known.name : '';
            nameInput.dataset.filled = nameInput.value;
            if (known) queueManager.clearEntryError(nameInput);
        });
        document.getElementById('call-next').addEventListener('click', () => {
            queueManager.rolloverIfNewDay();
            queueManager.confirmTicket = null;
            numberInput.value = formatTicket(queueManager.nextNumber());
            numberInput.dataset.next = numberInput.value;
            queueManager.clearEntryError(numberInput);
            if (useName()) {
                if (nameInput.dataset.filled) nameInput.value = nameInput.dataset.filled = '';
                nameInput.focus();
            } else {
                document.getElementById('add-patient').click();
            }
        });
        initKeypad(numberInput);
    }

    // Fields switched off in Settings
    if (!useName() || !useRoom()) {
        document.querySelector('.field-name').hidden = !useName();
        document.querySelector('.field-counter').hidden = !useRoom();
        document.querySelector('.add-form').classList.add('fewer-fields');
    }

    if (useRoom()) document.querySelector('.add-form').classList.add('with-room');

    document.getElementById('show-all').addEventListener('click', () => {
        document.getElementById('called-list').classList.toggle('is-all');
        queueManager.renderShowAll();
    });

    // Phone: the screen stays on while the queue is open. The browser lets go of
    // this when staff switch to another app, so ask again when they come back.
    const keepAwake = async () => {
        if (!phoneQuery || !phoneQuery.matches || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
        try { await navigator.wakeLock.request('screen'); } catch (e) { /* not allowed, e.g. low battery */ }
    };
    document.addEventListener('visibilitychange', keepAwake);
    keepAwake();

    // Staff stay at one counter: once chosen, the room is kept and skipped, so
    // number + Enter calls. "Change" (F9) opens it again.
    const lockBtn = document.getElementById('lock-room');
    // Shared queue: staff who chose to have no fixed counter pick one for each call
    const DECLINED_KEY = 'clinicNoCounter';
    const declined = () => {
        try { return SHARED && localStorage.getItem(DECLINED_KEY) === '1'; } catch (e) { return false; }
    };
    const setLock = (on) => {
        counterInput.disabled = on;
        document.getElementById('lock-name').textContent = on ? counterInput.value.trim() : '';
        document.querySelector('.field-counter').classList.toggle('is-locked', on);
        document.dispatchEvent(new Event('roomlockchange'));
    };
    const keepRoom = () => {
        if (!useRoom() || counterInput.disabled || declined() || !cleanRoom(counterInput.value)) return false;
        queueManager.clearEntryError(counterInput);
        setLock(true);
        return true;
    };
    keepRoom();
    // Left the field: keep the room. The short wait lets a tap on Call finish
    // before the field folds away on a phone.
    counterInput.addEventListener('blur', () => setTimeout(() => {
        if (document.activeElement !== counterInput) keepRoom();
    }, 300));
    lockBtn.addEventListener('click', () => {
        if (counterInput.disabled) {
            setLock(false);
            counterInput.focus();
            if (counterInput.select) counterInput.select();
        } else if (keepRoom()) {
            firstInput.focus();
        }
    });

    if (SHARED) {
        const decline = (on) => {
            try { localStorage.setItem(DECLINED_KEY, on ? '1' : ''); } catch (e) { /* ignore */ }
        };
        initStaffName({
            locked: () => counterInput.disabled ? counterInput.value : '',
            declined,
            set: (name) => {
                if (name) {
                    counterInput.value = name;
                    counterInput.dispatchEvent(new Event('input')); // saves it
                }
                setLock(!!name);
                decline(!name);
            }
        });
    }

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
            queueManager.clearEntryError(input);
            if (input === nameInput) nameInput.dataset.filled = '';
        });
    });

    document.getElementById('add-patient').addEventListener('click', async () => {
        const added = queueManager.addPatient(nameInput.value, counterInput.value, numberInput.value,
            !!numberInput.value && numberInput.dataset.next === numberInput.value);
        const patient = SHARED ? await added : added;
        if (patient) {
            // Shared: the patient display speaks, and calls wait their turn there
            if (!SHARED) {
                speechEngine.callPatient(patient.name, patient.counter, patient.ticket);
                callCooldown.start();
            }
            keepRoom();
            // Room is kept for the next patient; name (and number) start empty again
            nameInput.value = nameInput.dataset.filled = '';
            numberInput.value = '';
            delete numberInput.dataset.next;
            // On a phone the keyboard would hide the patient just called
            if (phoneQuery && phoneQuery.matches) {
                if (document.activeElement) document.activeElement.blur();
                window.scrollTo(0, 0);
            } else firstInput.focus();
            queueManager.updateUI();
        }
    });

    // Enter moves to the next field in use, and calls the patient from the last one
    const fields = [numberOn && numberInput, useName() && nameInput, useRoom() && counterInput].filter(Boolean);
    const showWait = () => {
        const n = callCooldown.secondsLeft();
        queueManager.showNotification(n ? t('waitToCall', { n }) : t('waitForVoice'), 'warning');
    };
    fields.forEach((input, i) => input.addEventListener('keypress', (e) => {
        if (e.key !== 'Enter') return;
        // Only the room was changed: back to the number, nothing to call yet
        if (input === counterInput && !firstInput.value.trim() && keepRoom()) {
            e.preventDefault();
            firstInput.focus();
            return;
        }
        // "Press Enter again": the other fields are already filled in
        const next = !queueManager.confirmTicket && fields.slice(i + 1).find(field => !field.disabled);
        if (next) next.focus();
        // What was typed stays, ready for Enter again
        else if (callCooldown.active()) showWait();
        else document.getElementById('add-patient').click();
    }));

    // Shortcuts for the patient being called, and the room lock
    const SHORTCUTS = { F2: 'recall-patient', F4: 'patient-arrived', F6: 'call-next', F8: 'no-response', F9: 'lock-room' };
    document.addEventListener('keydown', (e) => {
        if (!Object.hasOwn(SHORTCUTS, e.key) || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        const button = document.getElementById(SHORTCUTS[e.key]);
        if (e.repeat || !button || button.hidden || (e.key === 'F9' && !useRoom())) return;
        if (button.disabled) showWait();
        else button.click();
    });
}
