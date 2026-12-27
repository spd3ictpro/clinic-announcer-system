// The web app's rules, without a browser: node --test tests/*.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const root = path.join(import.meta.dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

// Runs script.js with just enough of a page for the queue
function app(settings = {}, saved = {}) {
    const store = new Map(Object.entries({ clinicDisplaySettings: JSON.stringify({ callMode: 'number', useRoom: false, ...settings }), ...saved }));
    const element = () => ({
        classList: { add() { }, remove() { } }, setAttribute() { }, removeAttribute() { },
        focus() { }, select() { }, append() { }, remove() { }, addEventListener() { }
    });
    // Only what the queue itself uses; script.js skips the parts of other pages
    const elements = Object.fromEntries(
        ['patient-name', 'counter-name', 'queue-number', 'entry-error', 'toast-container'].map(id => [id, element()]));
    const context = vm.createContext({
        console, performance, URLSearchParams, Event, Audio: class { addEventListener() { } }, setTimeout: () => 0, setInterval: () => 0, clearInterval() { }, clearTimeout() { },
        localStorage: {
            getItem: (key) => store.get(key) ?? null,
            setItem: (key, value) => store.set(key, String(value)),
            removeItem: (key) => store.delete(key)
        },
        document: {
            body: { dataset: {} }, documentElement: element(), addEventListener() { }, dispatchEvent() { }, createElement: element,
            getElementById: (id) => elements[id] || null, querySelector: () => null, querySelectorAll: () => []
        },
        navigator: { userAgent: '' }, location: { protocol: 'https:' }
    });
    context.window = context;
    context.addEventListener = () => { };
    vm.runInContext(`${read('script.js')}
        const events = [];
        callLog.add = (event, patient) => { events.push([event, patient.ticket]); };
        globalThis.app = { QueueManager, I18N, RECORDED, recordedCall, recordedBackup, roomInLanguage, formatTicket, events };`, context);
    return { ...context.app, store, elements };
}
const plain = (value) => JSON.parse(JSON.stringify(value));

test('a new call moves the last patient to Previous calls', () => {
    const { QueueManager, events } = app();
    const queue = new QueueManager();
    queue.addPatient('', '', '1');
    queue.addPatient('', '', '2');
    assert.equal(queue.currentlyCalling.ticket, 2);
    assert.deepEqual(plain(queue.calledList.map(p => p.ticket)), [1]);
    assert.equal(queue.totalCalled, 2);
    assert.deepEqual(plain(events), [['call', 1], ['call', 2]]);
});

test('numbers must be 1 to 9999', () => {
    const { QueueManager, elements } = app();
    const queue = new QueueManager();
    for (const number of ['0', '10000', '', 'abc']) {
        assert.equal(queue.addPatient('', '', number), false, number);
        assert.ok(elements['entry-error'].textContent, number);
    }
    assert.equal(queue.totalCalled, 0);
});

test('a number called before is called again, with a note', () => {
    const { QueueManager, events } = app({ callMode: 'mix', useRoom: true });
    const queue = new QueueManager();
    queue.addPatient('Ali', 'Kaunter 1', '12');
    queue.markNoResponse();
    queue.addPatient('Siti', 'Kaunter 1', '13');
    const patient = queue.addPatient('', 'Kaunter 2', '0012');
    assert.deepEqual([patient.name, patient.counter, patient.callCount], ['ALI', 'KAUNTER 2', 2]);
    assert.match(queue.beforeText(patient), /^Called before: .+, KAUNTER 1, No response$/);
    assert.equal(queue.currentlyCalling, patient);
    assert.deepEqual(plain(queue.calledList.map(p => p.ticket)), [13]);
    assert.deepEqual([queue.totalCalled, queue.totalRecalls], [2, 1]);
    queue.addPatient('', 'Kaunter 3', '12');
    assert.deepEqual([patient.counter, patient.callCount], ['KAUNTER 3', 3]);
    assert.deepEqual(plain(events.map(([event]) => event)), ['call', 'cna', 'call', 'recall', 'recall']);
});

test('the first patient of a long day is still known', () => {
    const { QueueManager } = app();
    const queue = new QueueManager();
    for (let n = 1; n <= 120; n++) queue.addPatient('', '', String(n));
    assert.equal(queue.addPatient('', '', '1').callCount, 2);
    assert.equal(queue.totalCalled, 120);
});

test('next number follows the last new one', () => {
    const { QueueManager } = app();
    const queue = new QueueManager();
    assert.equal(queue.nextNumber(), 1);
    for (const n of ['5', '3']) queue.addPatient('', '', n);
    assert.equal(queue.nextNumber(), 4);
    queue.addPatient('', '', '4');
    assert.equal(queue.nextNumber(), 6);
    queue.addPatient('', '', '3');
    assert.equal(queue.nextNumber(), 6);
});

test('recall and outcomes are counted and logged', () => {
    const { QueueManager, events } = app();
    const queue = new QueueManager();
    const first = queue.addPatient('', '', '1');
    queue.recallPatient();
    queue.markNoResponse();
    assert.equal(queue.calledList[0].noResponse, true);
    queue.recallFromList(first.id);
    assert.deepEqual([first.callCount, first.noResponse, queue.totalRecalls], [3, false, 2]);
    queue.markPatientArrived();
    assert.equal(queue.calledList[0].arrived, true);
    assert.equal(queue.currentlyCalling, null);
    assert.deepEqual(plain(events.map(([event]) => event)), ['call', 'recall', 'cna', 'recall', 'arrived']);
});

test('the queue is saved, and a new day starts empty', () => {
    const { QueueManager, store } = app();
    new QueueManager().addPatient('', '', '5');
    const again = new QueueManager();
    assert.equal(again.currentlyCalling.ticket, 5);
    again.addPatient('', '', '6');

    const saved = JSON.parse(store.get('clinicQueue'));
    store.set('clinicQueue', JSON.stringify({ ...saved, statsDate: '2000-01-01' }));
    const tomorrow = new QueueManager();
    assert.deepEqual([tomorrow.calledList.length, tomorrow.totalCalled], [0, 0]);
    assert.equal(tomorrow.currentlyCalling.ticket, 6, 'a patient being called over midnight stays');
});

test('names need a letter and are shown in capitals', () => {
    const { QueueManager } = app({ callMode: 'name' });
    const queue = new QueueManager();
    assert.equal(queue.addPatient(' 123 ', ''), false);
    assert.equal(queue.addPatient('  siti   aminah ', '').name, 'SITI AMINAH');
});

test('recorded voices say numbers and common rooms', () => {
    const { recordedCall } = app();
    assert.deepEqual(plain(recordedCall('', 47, 'KAUNTER FARMASI 2', 'ms')), [
        ['0_kosong', '0_kosong', '4_empat', '7_tujuh'], ['sila_ke', 'kaunter', 'farmasi', '2_dua']
    ].map(phrase => phrase.map(clip => `voice-yasmin/${clip}`)));
    assert.deepEqual(plain(recordedCall('', 1, 'KAUNTER FARMASI 2', 'en')[1]),
        ['please_go_to', 'pharmacy', 'counter', '2_two'].map(clip => `voice-emma/${clip}`));
    assert.equal(recordedCall('', 1, 'BILIK RAWATAN', 'ms'), null);
});

test('a recorded call never leaves out a name', () => {
    const { recordedCall, recordedBackup } = app({ callMode: 'mix' });
    assert.equal(recordedCall('ALI', 1, '', 'ms'), null);
    assert.equal(recordedBackup('ALI', 1, '', 'ms')[0].length, 4);
});

test('common rooms follow the announcement language', () => {
    const { roomInLanguage } = app();
    assert.equal(roomInLanguage('KAUNTER MAKMAL 2', 'en'), 'LAB COUNTER 2');
    assert.equal(roomInLanguage('LAB COUNTER 2', 'ms'), 'KAUNTER MAKMAL 2');
    assert.equal(roomInLanguage('BILIK RAWATAN', 'en'), 'BILIK RAWATAN');
});

test('English and Malay have the same texts, and the pages use existing ones', () => {
    const { I18N } = app();
    assert.deepEqual(Object.keys(I18N.en).sort(), Object.keys(I18N.ms).sort());
    for (const page of ['index.html', 'settings.html']) {
        for (const [, key] of read(page).matchAll(/data-i18n(?:-[a-z-]+)?="(\w+)"/g)) {
            assert.ok(Object.hasOwn(I18N.en, key), `${page}: ${key}`);
        }
    }
});

test('files kept for offline use exist, with every voice clip', () => {
    const { RECORDED } = app();
    const files = [...read('sw.js').matchAll(/'\.\/([^']+)'/g)].map(m => m[1]);
    for (const file of files) assert.ok(fs.existsSync(path.join(root, file)), file);
    for (const { digits, go, places } of Object.values(RECORDED)) {
        for (const clip of [...digits, go, ...Object.values(places)]) {
            assert.ok(files.includes(`assets/${clip}.mp3`), clip);
        }
    }
});
