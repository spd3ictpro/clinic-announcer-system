# Clinic Calling System

A web-based patient calling system for clinics with voice announcements, in English and Malay.

## Features

- **Add & Call**: Entering a patient calls them straight away; the previous patient moves to Called Today
- **Voice Announcements**: Spoken in Malay or English (Settings → Announcement language), with an adjustable chime
- **Queue Numbers (optional)**: Four-digit numbers (0001, 0002, …), off by default, and an option to call by number instead of name
- **Recall & No Response**: Recall a patient, mark them arrived, or mark no response (CNA); recall anyone from the Called Today list
- **Statistics**: Called and recalls today, reset each day
- **Light & Dark Theme**, English and Malay interface
- **Responsive Design**: Works on desktop, tablet and phone
- **Local Storage**: Saves data in the browser between sessions

## Live Demo

[View on GitHub Pages][(https://spd3ictpro.github.io/clinic-announcer-system/)](https://spd3ictpro.github.io/clinic-announcer-system/)

## How to Use

1. **Add & Call**: Enter the patient name and room, then press Add & Call
2. **Recall Patient**: If the patient doesn't respond, press Recall Patient
3. **Patient Arrived / No response (CNA)**: Mark the outcome; the patient stays in Called Today
4. **Recall later**: Use the recall button next to anyone in Called Today
5. **Settings** (gear menu): voice, volume, announcement language, queue numbers

## Running locally with the Malay voice (Windows)

Run `start.bat` (needs Python; see `requirements.txt`). It starts `server.py`, which serves the app at http://127.0.0.1:8080/ and provides the Microsoft Malay voices Yasmin (female) and Osman (male).

## Browser Support

- Chrome ✅ (Recommended)
- Edge ✅
- Firefox ✅
- Safari ✅ (Partial voice support)

## Deployment

This is a static web app that can be deployed on:
- GitHub Pages
- Netlify
- Vercel
- Any static web hosting

## License

MIT License - Free to use and modify
