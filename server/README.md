# Local speech server

The Chrome extension streams 16 kHz mono audio to this loopback-only server. The server sends audio and the selected English reference to Azure Speech. Interims update the reading preview. Final word assessments drive the spoken coach. The application does not save audio or display numerical scores.

Use Python 3.11 or 3.12 and an Azure Speech resource. From the project root in PowerShell:

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python.exe -m pip install -r server\requirements.txt
$env:AZURE_SPEECH_KEY = '<Azure Speech resource key>'
$env:AZURE_SPEECH_REGION = '<Azure resource region>'
$env:READING_EXTENSION_ID = '<AI Reading Companion ID shown in chrome://extensions>'
.venv\Scripts\python.exe -m uvicorn app:app --app-dir server --host 127.0.0.1 --port 8765
```

Keep the server bound to 127.0.0.1. The WebSocket accepts only the configured extension origin. Keep the Azure key out of source and Chrome settings. Reload the unpacked extension and refresh the reading page after updating extension code.

Start with a short passage. Compare clear speech in different accents, deliberate word errors and noise. The coach only intervenes on a context-aligned word supported by both low word- and phoneme-level accuracy. The current thresholds are conservative starting points and need validation with recorded examples. Continuous assessment does not guarantee a result at each word boundary.
