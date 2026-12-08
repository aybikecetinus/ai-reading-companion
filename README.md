# AI Reading Companion

AI Reading Companion is a Chrome extension for practising English pronunciation while reading a web page aloud. Select a passage, open the floating coach and start listening. The coach follows the passage and speaks up when the audio and the surrounding words support a clear pronunciation problem. It models the word, asks for a repeat and helps you resume where you paused. The interface displays neither a score nor a word counter.

This is a prototype. Live accuracy and latency across accents and noise conditions have not been benchmarked. Current support is for ordinary HTTPS pages. PDF viewing and vocabulary tutoring are outside the current release.

## How it works

1. The popup passes the selected passage to the coach on the page.
2. An offscreen Chrome document captures microphone audio. An AudioWorklet sends 16 kHz mono PCM to a Python WebSocket server running on your computer.
3. The server streams the audio and the reference passage to Azure Speech. Interim transcripts update the reading preview. Final word and phoneme assessments inform the decision to intervene.
4. When the coach speaks, the extension pauses recognition so the coach does not transcribe its own voice. Chrome speech synthesis plays the example and the confirmation.

Azure Speech provides both live speech-to-text and pronunciation assessment against the selected text. A mismatched transcript alone does not trigger an interruption. The Azure key stays in the server environment. Your audio and selected text are sent to Azure during practice. The project does not save audio.

## Set up Azure Speech

1. In the [Azure Portal](https://portal.azure.com/), create a **Speech** resource.
2. For a trial, choose **Free F0** if available. Check the included quota and current terms on the [Azure Speech pricing page](https://azure.microsoft.com/pricing/details/speech/).
3. Open the resource's **Keys and Endpoint** page and note its key and region. The region is an identifier such as `westeurope`. Keep the key private.

## Run locally on Windows

You need Chrome 116 or later and Python. The local server and installed Azure SDK were checked with Python 3.15.

1. Clone the repository. Open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and select the repository root. Copy the extension ID from its card.
2. In PowerShell at the repository root, create a Python environment and install the server dependencies.

   ```powershell
   python -m venv .venv
   .venv\Scripts\python.exe -m pip install -r server\requirements.txt
   ```

3. Set the key, Azure region and extension ID in the same PowerShell session. The prompt masks the key as you type.

   ```powershell
   $env:AZURE_SPEECH_KEY = Read-Host -Prompt "Azure Speech key" -MaskInput
   $env:AZURE_SPEECH_REGION = Read-Host -Prompt "Azure Speech region"
   $env:READING_EXTENSION_ID = Read-Host -Prompt "Chrome extension ID"
   .venv\Scripts\python.exe -m uvicorn app:app --app-dir server --host 127.0.0.1 --port 8765
   ```

4. Keep the server running. On an HTTPS page select an English sentence, open the extension and choose **Start Reading**. Then choose **Start Listening** in the coach and grant microphone permission in Chrome.
5. Try a short sentence such as *The ship is ready to leave.* Read it naturally, then try a clearly different vowel in *ship* in a fresh session. Clear reading should continue without interruption. Whether a correction triggers depends on the evidence returned by Azure. Use **Microphone Test** to check the input signal independently.

Keep the server bound to `127.0.0.1`. The WebSocket accepts the configured extension origin. Use [server/README.md](server/README.md) for the server setup and test details.

## Project files

| Path | Purpose |
| --- | --- |
| `manifest.json` | Chrome Manifest V3 configuration, permissions and extension entry points |
| `popup.html`, `popup.css`, `popup.js` | Extension menu, selected text and reading controls |
| `content/content.js` | Floating coach, reference alignment and spoken correction loop |
| `background.js` | Reading-tab ownership, microphone commands and message routing |
| `audio/offscreen.html`, `audio/audio-manager.js` | Microphone capture, signal level and streaming connection |
| `audio/pcm-capture.js` | AudioWorklet that packages microphone samples for streaming |
| `audio/embedded-permission.*` | In-page microphone permission flow |
| `audio/microphone-test.*` | Standalone microphone input check |
| `server/app.py`, `server/requirements.txt` | Local WebSocket server and Python dependencies |

