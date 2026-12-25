# Clinic Calling System

A web-based patient calling system for clinics. Staff add a patient and the system calls them straight away with a chime and a spoken announcement, in Malay or English.

## Features

- **Add & Call**: Enter the queue number (or name, and room if used) and press Add & Call. The patient is announced immediately and the previous patient moves to Called Today.
- **Voice announcements**: Spoken in Malay or English (Settings → Announcement language). The sentence, the voice list and the digits all follow that language. Adjustable voice volume, chime volume and speech rate, with a Test Voice button.
- **Recorded Malay voice (default)**: Yasmin, recorded as separate words in `assets/voice-yasmin`, works without internet. It says "kosong kosong kosong satu, sila ke bilik satu". It knows digits, bilik, kaunter, farmasi, makmal, pembayaran, pendaftaran, stesen and tingkat (and their English names, such as Room 1). A call with a patient name or any other room is spoken entirely by another voice. Computers already in use switch to it once when they are updated; a voice chosen after that is kept.
- **Other Malay voices**: Microsoft Yasmin (female) and Osman (male) through the local helper, plus any voice installed on the computer.
- **Three ways to call**: Choose in Settings.
  - **Number only** (default): staff type a number (1–9999, shown as 0001, 1001), read digit by digit, for example "kosong kosong kosong satu" or "zero zero zero one". No names are shown or announced.
  - **Name only**: the voice says the name. **Show queue number** can add a number on screen; it is not announced.
  - **Mix**: number and name are both shown, and the voice says the number, then the name.
- **Queue numbers** can't be reused on the same day.
- **Rooms (optional, off by default)**: Switch on **Use rooms** to type and show a room. The voice then adds "sila ke…" / "please proceed to…". Add your rooms to the **Room list** in Settings (pick one the recorded voice can say and add a number, or type another name) and staff choose from it instead of typing; Settings marks which rooms the recorded voice can say.
- Computers already in use keep their way of calling when they are updated.
- **Recall and outcomes**: Recall a patient, mark them **Arrived**, or mark **No response (CNA)**. Anyone in **Called Today** can be recalled with one tap.
- **Call cooldown**: After each call, new calls and recalls wait 8 seconds, and until the voice has finished, so announcements don't overlap. Change it in Settings → Display (0 to 60 seconds, 0 = off). The buttons show the seconds left. Arrived and No response still work.
- **Keyboard workflow**: Enter moves to the next field and calls from the last one. **Lock** the room (F9) and it is skipped, so typing a number and pressing Enter calls. F2 recalls, F4 marks Arrived, F8 marks No response; the cursor then returns to the number.
- **Patient display**: A full-screen page for a TV or second monitor in the waiting area. It shows who is being called, the room and the last three calls, and updates live.
- **Statistics**: Called and recalls today, reset automatically each day.
- **Reset stored data**: A button in Settings clears the saved patient data and keeps your settings.
- **Look and feel**: Liquid-glass interface in light and dark themes, English and Malay interface, responsive from phone to desktop.
- **Accessible**: Keyboard friendly, screen-reader announcements, 44px touch targets, and layouts that hold up with large text or reduced motion and transparency.

## Live Demo

[View on GitHub Pages](https://spd3ictpro.github.io/clinic-announcer-system/)

The demo is the static app only. The recorded Yasmin voice works there. The online Yasmin and Osman voices need the local helper (see below); for names, the demo uses the voices already available in the visitor's browser.

## How to Use

1. **Add & Call**: Enter the queue number, then press Add & Call. Name and room fields appear when they are switched on in Settings.
2. **Recall Patient**: If the patient doesn't respond, press Recall Patient.
3. **Patient Arrived / No response (CNA)**: Mark the outcome. The patient stays in Called Today.
4. **Recall later**: Use the recall button next to anyone in Called Today.
5. **Patient display**: See [Patient display](#patient-display) below.
6. **Settings** (gear menu → Settings):
   - **Display**: how to call patients (name, number or mix), show queue number, use rooms.
   - **Voice Settings**: announcement language, voice, volumes, speech rate, Test Voice.
   - **Stored data**: reset patient data.

The gear menu also switches the light/dark theme and the interface language.

## Patient display

1. Connect the TV or monitor to the clinic PC and set Windows to **Extend** (Windows + P).
2. Press the screen button next to the gear. A new window opens.
3. Drag it onto the TV, then double-click it (or press F) for full screen. Esc leaves full screen.

- It follows the staff page in the same browser on the same PC. It does not work on a separate computer or a smart TV's own browser.
- It is silent: the chime and voice come from the staff page, so keep that open.
- It uses the announcement language and the app's light or dark theme.
- It shows what the chosen way of calling uses. For privacy, **Number only** keeps names off the screen.

## Offline installation (Windows)

For a clinic PC with no internet. The app runs straight from files (no server, no Python). Numbers and common rooms use the recorded Yasmin voice; names use the voices already installed in Windows. The installer copies it to `%LOCALAPPDATA%\Programs\ClinicCalling` and adds a **Clinic Calling System** shortcut to the Desktop and Start menu, which opens the app in its own Chrome window (Edge if Chrome is missing).

Three ways to get it (also on the [install page](https://spd3ictpro.github.io/clinic-announcer-system/install.html)):

1. **ZIP (offline / USB):** download the [ZIP](https://github.com/spd3ictpro/clinic-announcer-system/archive/refs/heads/main.zip), extract it, open `deploy` and double-click `install.bat`. No internet needed on the clinic PC.
2. **install.bat:** download [`deploy/install.bat`](https://spd3ictpro.github.io/clinic-announcer-system/deploy/install.bat) and double-click it. It pulls the latest app from GitHub (internet needed once).
3. **PowerShell:**
   ```powershell
   Invoke-WebRequest https://spd3ictpro.github.io/clinic-announcer-system/deploy/install.ps1 -OutFile install.ps1
   powershell -ExecutionPolicy Bypass -File .\install.ps1 -FromGitHub
   ```

Notes:
- Windows may warn about downloaded scripts: choose **More info → Run anyway**. The scripts are plain text. SHA-256 hashes are in `deploy/hashes.json` (regenerate with `deploy\make-hashes.ps1`).
- **Malay voice for names:** the recorded voice can't say names. Windows provides only one Malay voice, *Rizwan* (male). If Settings says it is missing, add it under Windows Settings → Time & language → Language & region → Malay → Text-to-speech (internet needed once). The online Yasmin and Osman voices are not part of the offline install.
- **Updating:** run `deploy\update.bat` (internet needed). **Removing:** `deploy\uninstall.bat`.
- **Data** is kept per PC in `%LOCALAPPDATA%\ClinicCalling\profile` (a separate Chrome profile, so clearing normal browsing data does not delete it). There is no automatic update or sync between PCs.

## Running locally with the Malay voices (Windows)

Run `start.bat` (needs Python; see `requirements.txt`). It starts `server.py`, which serves the app at http://127.0.0.1:8080/ and provides the Microsoft Malay voices Yasmin and Osman. If Yasmin takes longer than 4 seconds, Osman is tried for up to 4 seconds. If he doesn't answer either, an installed Malay or Indonesian voice speaks instead; without one, the recorded voice says the number (and the room, if it can). They are fetched from Microsoft's online voice service through the unofficial `edge-tts` package, so they need internet access.

If you would rather use voices already on the PC, Settings has an installer guide for the Windows Malay voices.

## Data and privacy

- Everything is stored in the browser's `localStorage` on that computer: today's patients (names, rooms, queue numbers, call counts), today's counts, and your settings. There is no database or account.
- Data does not sync between computers or browsers, and Called Today is cleared automatically each new day.
- Names are saved unencrypted in the browser profile, so on a shared PC use a separate profile or screen lock, and use **Reset patient data** when needed.
- The local helper doesn't store anything. The recorded voice sends nothing. When the online Yasmin or Osman voice is used, the spoken sentence (name or queue number, and room) is sent to Microsoft's online voice service to produce the audio.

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

## License

MIT License - Free to use and modify
