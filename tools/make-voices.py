"""Makes the recorded voices again with your own Azure AI Speech resource.

Use a paid (S0) resource: Microsoft's terms for the audio differ for the free
tier, so read the current Product Terms first. Needs ffmpeg on the PATH.

    set AZURE_SPEECH_KEY=...
    set AZURE_SPEECH_REGION=southeastasia
    python tools/make-voices.py            all clips
    python tools/make-voices.py emma       one voice

A voice's clips are replaced only when all of its new ones are ready.
Listen to them before a release: Settings > Voice > Test voice.
"""
import array
import math
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from xml.sax.saxutils import escape

ASSETS = Path(__file__).resolve().parent.parent / 'assets'
RATE = 48000
LOUDNESS = 0.12  # average level of the spoken part; the same for every clip
VOICES = {
    'yasmin': ('ms-MY', 'ms-MY-YasminNeural', {
        '0_kosong': 'Kosong', '1_satu': 'Satu', '2_dua': 'Dua', '3_tiga': 'Tiga', '4_empat': 'Empat',
        '5_lima': 'Lima', '6_enam': 'Enam', '7_tujuh': 'Tujuh', '8_lapan': 'Lapan', '9_sembilan': 'Sembilan',
        'sila_ke': 'Sila ke', 'bilik': 'Bilik', 'kaunter': 'Kaunter', 'farmasi': 'Farmasi', 'makmal': 'Makmal',
        'pembayaran': 'Pembayaran', 'pendaftaran': 'Pendaftaran', 'stesen': 'Stesen', 'tingkat': 'Tingkat',
    }),
    'emma': ('en-US', 'en-US-EmmaNeural', {
        '0_zero': 'Zero', '1_one': 'One', '2_two': 'Two', '3_three': 'Three', '4_four': 'Four',
        '5_five': 'Five', '6_six': 'Six', '7_seven': 'Seven', '8_eight': 'Eight', '9_nine': 'Nine',
        'please_go_to': 'Please go to', 'room': 'Room', 'counter': 'Counter', 'pharmacy': 'Pharmacy', 'lab': 'Lab',
        'payment': 'Payment', 'registration': 'Registration', 'station': 'Station', 'level': 'Level',
    }),
}


def speak(lang, voice, text):
    """The text as 48 kHz 16-bit mono samples, from Azure."""
    ssml = (f"<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='{lang}'>"
            f"<voice name='{voice}'><prosody rate='-20%'>{escape(text)}.</prosody></voice></speak>")
    region = os.environ['AZURE_SPEECH_REGION']
    request = urllib.request.Request(
        f'https://{region}.tts.speech.microsoft.com/cognitiveservices/v1', ssml.encode(), {
            'Ocp-Apim-Subscription-Key': os.environ['AZURE_SPEECH_KEY'],
            'Content-Type': 'application/ssml+xml',
            'X-Microsoft-OutputFormat': 'raw-48khz-16bit-mono-pcm',
            'User-Agent': 'make-voices',
        })
    with urllib.request.urlopen(request, timeout=30) as answer:
        return answer.read()


def tidy(pcm):
    """Cuts the silence around the word and gives every clip the same loudness."""
    samples = array.array('h', pcm)
    step = RATE // 200  # 5 ms
    levels = [math.sqrt(sum(s * s for s in samples[i:i + step]) / step) / 32768
              for i in range(0, len(samples) - step + 1, step)]
    if not levels or max(levels) < 0.01:
        raise ValueError('the clip is silent')
    spoken = [i for i, level in enumerate(levels) if level > max(levels) * 0.02]  # low, to keep soft s and f
    start, end = max(0, spoken[0] - 8) * step, (spoken[-1] + 11) * step
    loud = [level for level in levels if level > max(levels) * 0.1]
    gain = LOUDNESS / math.sqrt(sum(level * level for level in loud) / len(loud))
    return samples[start:end].tobytes(), gain


def save(pcm, gain, path):
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-',
                    '-af', f'volume={gain},alimiter=limit=0.8:level=false', '-c:a', 'libmp3lame', '-b:a', '128k',
                    str(path)], input=pcm, check=True)


def main():
    names = sys.argv[1:] or list(VOICES)
    if any(name not in VOICES for name in names):
        sys.exit(f'Choose from: {", ".join(VOICES)}')
    if not shutil.which('ffmpeg'):
        sys.exit('ffmpeg was not found on the PATH.')
    if not os.environ.get('AZURE_SPEECH_KEY') or not os.environ.get('AZURE_SPEECH_REGION'):
        sys.exit('Set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION first.')
    for name in names:
        lang, voice, words = VOICES[name]
        with tempfile.TemporaryDirectory() as folder:
            def make(clip):
                save(*tidy(speak(lang, voice, words[clip])), Path(folder, f'{clip}.mp3'))
            with ThreadPoolExecutor(4) as pool:
                list(pool.map(make, words))
            for clip in words:
                shutil.copyfile(Path(folder, f'{clip}.mp3'), ASSETS / f'voice-{name}' / f'{clip}.mp3')
        print(f'{name}: {len(words)} clips')
    print('Now update assets/VOICES.txt and the cache number in sw.js.')


if __name__ == '__main__':
    main()
