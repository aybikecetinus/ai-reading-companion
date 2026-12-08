import asyncio
import json
import os

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
import azure.cognitiveservices.speech as speechsdk

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


def assessment_words(raw_result):
    best = json.loads(raw_result).get("NBest", [])
    if not best:
        return []
    words = []
    for entry in best[0].get("Words", []):
        assessment = entry.get("PronunciationAssessment", {})
        phonemes = [
            phoneme.get("PronunciationAssessment", {}).get("AccuracyScore")
            for phoneme in entry.get("Phonemes", [])
        ]
        words.append({
            "word": entry["Word"],
            "error": assessment.get("ErrorType"),
            "accuracy": assessment.get("AccuracyScore", 100),
            "lowestPhoneme": min(
                (score for score in phonemes if isinstance(score, (int, float))),
                default=100,
            ),
        })
    return words


@app.websocket("/speech")
async def speech(websocket: WebSocket):
    extension_id = os.getenv("READING_EXTENSION_ID")
    expected_origin = f"chrome-extension://{extension_id}"
    if not extension_id or websocket.headers.get("origin") != expected_origin:
        await websocket.close(code=1008)
        return

    await websocket.accept()
    key = os.getenv("AZURE_SPEECH_KEY")
    region = os.getenv("AZURE_SPEECH_REGION")
    if not key or not region:
        await websocket.send_json({"type": "error", "status": "Set Azure Speech credentials on the local server."})
        await websocket.close()
        return

    stream = recognizer = None
    sender = None
    accepting_events = True
    loop = asyncio.get_running_loop()
    results = asyncio.Queue(maxsize=32)

    def publish(update):
        if not accepting_events:
            return
        if results.full():
            # Surface a slow receiver rather than silently discarding final words.
            while not results.empty():
                results.get_nowait()
            update = {"type": "error", "status": "Speech results could not keep up. Stop and try again."}
        results.put_nowait(update)

    def emit(update):
        loop.call_soon_threadsafe(publish, update)

    async def forward_results():
        while True:
            update = await results.get()
            await websocket.send_json(update)
            if update["type"] == "error":
                await websocket.close(code=1011)
                return

    try:
        setup = await asyncio.wait_for(websocket.receive_json(), timeout=5)
        reference = setup.get("reference") if isinstance(setup, dict) else None
        if not isinstance(reference, str) or not reference.strip() or len(reference) > 10000:
            await websocket.send_json({"type": "error", "status": "Select a shorter passage (up to 10,000 characters)."})
            await websocket.close(code=1008)
            return

        config = speechsdk.SpeechConfig(subscription=key, region=region)
        config.speech_recognition_language = "en-US"
        config.set_property(speechsdk.PropertyId.Speech_SegmentationSilenceTimeoutMs, "350")
        stream_format = speechsdk.audio.AudioStreamFormat(
            samples_per_second=16000, bits_per_sample=16, channels=1
        )
        stream = speechsdk.audio.PushAudioInputStream(stream_format=stream_format)
        audio = speechsdk.audio.AudioConfig(stream=stream)
        recognizer = speechsdk.SpeechRecognizer(speech_config=config, audio_config=audio)
        assessment = speechsdk.PronunciationAssessmentConfig(
            reference_text=reference,
            grading_system=speechsdk.PronunciationAssessmentGradingSystem.HundredMark,
            granularity=speechsdk.PronunciationAssessmentGranularity.Phoneme,
            enable_miscue=False,
        )
        assessment.apply_to(recognizer)

        def on_final(event):
            if event.result.reason == speechsdk.ResultReason.RecognizedSpeech:
                raw = event.result.properties.get_property(speechsdk.PropertyId.SpeechServiceResponse_JsonResult)
                try:
                    words = assessment_words(raw)
                except (ValueError, TypeError, KeyError):
                    words = []
                emit({"type": "final", "text": event.result.text, "words": words})

        recognizer.recognizing.connect(lambda event: emit({"type": "interim", "text": event.result.text}))
        recognizer.recognized.connect(on_final)
        recognizer.canceled.connect(lambda event: emit({
            "type": "error",
            "status": "Azure Speech ended the session. Check the local credentials, region and network.",
        }))
        recognizer.session_stopped.connect(lambda event: emit({
            "type": "error", "status": "Azure Speech ended the session. Stop and try again.",
        }))
        await asyncio.to_thread(recognizer.start_continuous_recognition_async().get)
        await websocket.send_json({"type": "ready"})
        sender = asyncio.create_task(forward_results())

        while True:
            frame = await websocket.receive_bytes()
            if len(frame) != 640:
                await websocket.close(code=1003)
                break
            stream.write(frame)
    except (WebSocketDisconnect, RuntimeError):
        pass
    except Exception:
        if sender is None:
            await websocket.send_json({"type": "error", "status": "Could not start Azure Speech. Check the local server configuration."})
            await websocket.close(code=1011)
    finally:
        accepting_events = False
        if sender:
            sender.cancel()
            await asyncio.gather(sender, return_exceptions=True)
        if stream:
            stream.close()
        if recognizer:
            await asyncio.to_thread(recognizer.stop_continuous_recognition_async().get)
