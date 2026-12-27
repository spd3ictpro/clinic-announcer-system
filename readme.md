# Clinic Calling System

A web-based patient calling system for clinics. Staff add a patient and the system calls them straight away with a chime and a spoken announcement, in Malay or English.

## Features

- **Call**: Enter the queue number (or name, and room if used) and press Call. The patient is announced immediately and the previous patient moves to Previous calls.
- **Voice announcements**: Spoken in Malay or English (Settings → Calling). The sentence, the voice list and the digits all follow that language. Adjustable voice volume, chime volume and speech rate, with a Test voice button.
- **Recorded voices (default)**: Yasmin for Malay (`assets/voice-yasmin`) and Emma for English (`assets/voice-emma`), recorded as separate words, work without internet. They say "kosong kosong kosong satu, sila ke bilik satu" or "zero zero zero one, please go to room one". They know digits, bilik, kaunter, farmasi, makmal, pembayaran, pendaftaran, stesen and tingkat (and their English names, such as Room 1). A call with a patient name or any other room is spoken entirely by another voice. Computers already in use switch to the Malay one once when they are updated; a voice chosen after that is kept. An English voice chosen before is also kept.
- **Other Malay voices**: Microsoft Yasmin (female) and Osman (male) through the local helper, plus any voice installed on the computer.
- **Three ways to call**: Choose in Settings.
  - **Number only** (default): staff type a number (1–9999, shown as 0001, 1001), read digit by digit, for example "kosong kosong kosong satu" or "zero zero zero one". No names are shown or announced.
  - **Name only**: the voice says the name. **Show queue number** can add a number on screen; it is not announced.
  - **Mix**: number and name are both shown, and the voice says the number, then the name.
- **Calling a number again**: typing a number that was already called today calls that patient again, for example to another counter. A note says when, where and how the earlier call ended, and the name is filled in. It counts as a recall.
- **Call next** (F6): calls the number after the last new one. When names are used, it fills in the number.
- **Clinic name**: set it in Settings → System to show it on the patient display.
- **Rooms (optional, off by default)**: Switch on **Use rooms or counters** to type and show a room. The voice then adds "sila ke…" / "please go to…". Add your rooms to the room list in Settings (pick one the recorded voice can say and add a number, or type another name) and staff choose from it instead of typing; Settings marks which rooms the recorded voice can say. Common rooms follow the announcement language: "Kaunter Makmal 2" becomes "Lab Counter 2" in English, and back. Other names stay as typed.
- Computers already in use keep their way of calling when they are updated.
- **Recall and outcomes**: Recall a patient, mark them **Arrived**, or mark **No response**. Anyone in **Previous calls** can be recalled with one tap.
- **Call cooldown**: After each call, new calls and recalls wait 8 seconds, and until the voice has finished, so announcements don't overlap. Change it in Settings → Calling (0 to 60 seconds, 0 = off). The buttons show the seconds left. Arrived and No response still work.
- **Keyboard workflow**: Enter moves to the next field and calls from the last one. The room is kept once it is chosen and then skipped, so typing a number and pressing Enter calls; **Change** (F9) opens it again. F2 recalls, F4 marks Arrived, F6 calls the next number, F8 marks No response; the cursor then returns to the number.
- **Patient display**: A full-screen page for a TV or second monitor in the waiting area. It shows who is being called, the room and the last three calls, and updates live.
- **Shared queue (installer build)**: Several staff PCs call from one queue, with one speaker and TV. See [Shared queue](#shared-queue-several-pcs).
- **Statistics**: Called and recalls today, reset automatically each day.
- **Call log**: Settings → Call log shows what happened in the last 90 days: each call, recall, Arrived and No response, with the time, number, name and room. Pick a day or search. With a shared queue it also shows the staff name, and whether each call was announced or missed.
- **Reset stored data**: A button in Settings clears today's patient data and keeps your settings and the call log.
- **Look and feel**: Liquid-glass interface in light and dark themes, English and Malay interface, responsive from phone to desktop.
- **Accessible**: Keyboard friendly, screen-reader announcements, 44px touch targets, and layouts that hold up with large text or reduced motion and transparency.

## Web app or installer build

| | Web app | Installer build |
|---|---|---|
| Where it runs | Opened from a [link](https://spd3ictpro.github.io/clinic-announcer-system/), nothing to install | On your own Windows PC |
| PCs | One | One, or several with a [shared queue](#shared-queue-several-pcs) |
| Internet | Needed for the first visit | Not needed after installing |
| Best for | Trying it out, or one PC | Clinic use |

With a shared queue, only the **host PC** needs the installer. The other **staff PCs** open the host PC's address in Chrome.

### Web app

[View on GitHub Pages](https://spd3ictpro.github.io/clinic-announcer-system/)

The web app is static files only. The recorded voices work there. The online Yasmin and Osman voices need the local helper (see below); for names, the web app uses the voices already available in the visitor's browser.

## How to Use

1. **Call**: Enter the queue number, then press Call. Name and room fields appear when they are switched on in Settings.
2. **Recall patient**: If the patient doesn't respond, press Recall patient.
3. **Patient arrived / No response**: Mark the outcome. The patient stays in Previous calls.
4. **Recall later**: Use the recall button next to anyone in Previous calls.
5. **Patient display**: See [Patient display](#patient-display) below.
6. **Settings** (gear menu → Settings):
   - **Calling**: announcement language, how to call patients (number, name or mix), show queue number, rooms or counters, wait between calls.
   - **Voice**: voice, volumes, speech rate, Test voice.
   - **Call log**: the last 90 days, and a button to delete it.
   - **Staff PCs** (shared queue only): the address for the other PCs.
   - **System**: clinic name, version or installer download, reset patient data.

The gear menu also switches the light/dark theme, the animations and the interface language, for that PC only. Until **Animations** is used, it follows **Animation effects** in Windows.

## Patient display

1. Connect the TV or monitor to the clinic PC and set Windows to **Extend** (Windows + P).
2. Press the screen button next to the gear. A new window opens.
3. Drag it onto the TV, then double-click it (or press F) for full screen. Esc leaves full screen.

- This describes a single PC. With a [shared queue](#shared-queue-several-pcs) the display works on any PC and makes the sound itself.
- It follows the staff page in the same browser on the same PC. It does not work on a separate computer or a smart TV's own browser.
- It is silent: the chime and voice come from the staff page, so keep that open.
- It uses the announcement language and the app's light or dark theme.
- It shows what the chosen way of calling uses. For privacy, **Number only** keeps names off the screen.

## Shared queue (several PCs)

Part of the [installer build](#installer-build-windows).

One **host PC** holds the queue. The other PCs open it in Chrome over the clinic network, with nothing to install and no internet needed.

**Set up**
1. On the host PC, run `ClinicCallingSetup.exe` and choose **Several PCs (shared queue)**. Answer **Yes** when Windows asks for permission: this lets PCs on the same network connect.
2. Connect the speaker and TV to the host PC, open **Clinic Patient Display** on it and drag it to the TV. It shows and speaks every call, and opens by itself when someone signs in to Windows.
3. On the other PCs, open the address the installer shows, such as `http://192.168.1.10:8080/` (also in Settings), and enter a staff name.

The server starts when someone signs in to Windows on the host PC. Give that PC a fixed network address, or the address may change.

**How it works**
- Calls are announced one at a time, in the order they were made. Staff see "Waiting to announce", then "Announced". **Wait between calls** is the shortest time from one announcement to the next.
- Each staff member has their own current patient. Recall, Arrived and No response only affect that patient. Previous calls is shared and shows who called.
- For a counter per staff member, such as Kaunter Farmasi 1 and 2: switch on **Use rooms or counters** and add the counters to the room list in Settings. Each PC then asks for its counter once and remembers it. Recalling a patient sends them to the counter that recalls them.
- Any PC can call a number again. If another staff member is serving that patient now, the page says so and asks for Enter a second time. **Call next** gives each PC a different number.
- The display keeps the last announced number until the next one.
- Settings apply to every PC and can only be changed on the host PC, as can **Reset patient data**. Staff PCs keep their own name, counter, theme and screen language.
- Only a display on the host PC makes sound. Other PCs can open the display too, but it stays silent.
- Without a connection to the host PC, or without a display that has its sound on, calls are refused and a red bar says why.
- If the display is opened in an ordinary browser window, click it once to allow sound.

**Privacy:** there is no password, and the connection is not encrypted. Anyone on the same network can open the page, so use the staff network, not the patient Wi-Fi. **Number only** keeps names out of it. Today's calls are in `%LOCALAPPDATA%\ClinicCalling\server\queue.db` on the host PC and are deleted when the next day starts. The call log is in the same file for 90 days, including any names, and can only be opened on the host PC.

## Installer build (Windows)

For clinic use, with or without internet. It is one file: [`ClinicCallingSetup.exe`](https://github.com/spd3ictpro/clinic-announcer-system/releases/latest/download/ClinicCallingSetup.exe) (Windows 10/11, 64-bit).

1. Download it, or copy it to the clinic PC with a USB drive, and double-click it. The clinic PC needs no internet and no administrator rights.
2. Choose **One PC** or **Several PCs (shared queue)**. For several PCs, see [Shared queue](#shared-queue-several-pcs).
3. Open **Clinic Calling System** from the Desktop or Start menu. It opens in its own Chrome window (Edge if Chrome is missing).

- **Warning from Windows:** the program is not code-signed, so Windows may show "Windows protected your PC": choose **More info → Run anyway**. Its SHA-256 is in `deploy/hashes.json` and on the [install page](https://spd3ictpro.github.io/clinic-announcer-system/install.html).
- **Voice:** numbers and common rooms use the recorded voices (Yasmin for Malay, Emma for English). They can't say names; those use a voice installed in Windows, which has one Malay voice, *Rizwan* (male). If Settings says it is missing, add it under Windows Settings → Time & language → Language & region → Malay → Text-to-speech (internet needed once). The online Yasmin and Osman voices are not part of the installer build.
- **Updating:** run the newest `ClinicCallingSetup.exe`. Data and settings are kept. Settings shows when a newer version is on GitHub (needs internet; nothing about the clinic is sent), but nothing is installed by itself. With several PCs, update the host PC only: open staff pages and the patient display reload themselves. Put the display back to full screen afterwards, and click it if it asks to turn on the sound.
- **Removing:** Windows Settings → Apps → Installed apps → Clinic Calling System. It asks whether to keep the patient data.
- **Files:** the app is in `%LOCALAPPDATA%\Programs\ClinicCalling`. With **One PC**, data is in `%LOCALAPPDATA%\ClinicCalling\profile`, a separate Chrome profile, so clearing normal browsing data does not delete it.
- **Installed with the older `install.bat`?** Run `ClinicCallingSetup.exe` once. It replaces the old files and keeps the data.

### Building it

The installer build is written in Rust, in `installer/`. One program installs, updates, uninstalls and runs the shared queue (SQLite), with the web app's files inside it. With [Rust](https://rustup.rs) and the Visual Studio C++ build tools:

```powershell
powershell -ExecutionPolicy Bypass -File installer\release.ps1
```

This makes `installer\target\ClinicCallingSetup.exe` and updates `deploy/hashes.json`. Upload that same file to a GitHub release: a new build has a different SHA-256. `ClinicCalling.exe --serve --port 8080` runs only the shared queue, for testing.

## Tests

```powershell
node --test tests/*.test.mjs                               # web app (Node 22 or newer)
cargo test --locked --manifest-path installer/Cargo.toml   # shared queue
```

Run both before a release.

## Running locally with the Malay voices (Windows)

Run `start.bat` (needs Python; see `requirements.txt`). It starts `server.py`, which serves the app at http://127.0.0.1:8080/ and provides the Microsoft Malay voices Yasmin and Osman. If Yasmin takes longer than 4 seconds, Osman is tried for up to 4 seconds. If he doesn't answer either, an installed Malay or Indonesian voice speaks instead; without one, the recorded voice says the number (and the room, if it can). They are fetched from Microsoft's online voice service through the unofficial `edge-tts` package, so they need internet access.

If you would rather use voices already on the PC, Settings has an installer guide for the Windows Malay voices.

## Data and privacy

- This is for a single PC. For the shared queue, see [above](#shared-queue-several-pcs).
- Everything is stored in the browser's `localStorage` on that computer: today's patients (names, rooms, queue numbers, call counts), today's counts, and your settings. The [call log](#features) is in the browser's IndexedDB for 90 days, with the same details. There is no account.
- Data does not sync between computers or browsers, and Previous calls is cleared automatically each new day.
- Names are saved unencrypted in the browser profile, so on a shared PC use a separate profile or screen lock, and use **Reset patient data** and **Delete call log** when needed.
- The local helper doesn't store anything. The recorded voices send nothing. When the online Yasmin or Osman voice is used, the spoken sentence (name or queue number, and room) is sent to Microsoft's online voice service to produce the audio.

## Browser Support

- Chrome: tested (recommended). Edge uses the same engine and should behave the same.
- Firefox and Safari: should work, with some differences (the glass blur and rounded "squircle" corners fall back to plainer styling where unsupported; voice availability varies by browser and system)

## Deployment

This is a static web app that can be deployed on:
- GitHub Pages
- Netlify
- Vercel
- Any static web hosting

For the Yasmin and Osman voices, run it locally with `start.bat`.

## Privacy and terms

See `privacy.html` and `terms.html` (English and Malay). Update them, and their date, when the app starts to save or send something new. New public pages also go in `sitemap.xml`.

## License

MIT: see [LICENSE](LICENSE). It does not cover the recorded voices, which were made with Microsoft voices: see [assets/VOICES.txt](assets/VOICES.txt). `tools/make-voices.py` makes them again with your own Azure AI Speech resource.
