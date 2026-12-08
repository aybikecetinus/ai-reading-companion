// Aktif mikrofon ses akışı.
let mediaStream = null;
let meterContext = null;
let meterTimer = null;
let speechSession = null;

function sendSpeechUpdate(update) {
    chrome.runtime.sendMessage({
        target: "background",
        type: "MIC_SPEECH",
        ...update
    }).catch(() => {});
}

function stopSpeechRecognition() {
    const session = speechSession;
    speechSession = null;
    if (!session) return;

    session.source?.disconnect();
    session.processor?.disconnect();
    session.mute?.disconnect();
    if (session.processor) session.processor.port.onmessage = null;
    clearTimeout(session.startTimeout);
    session.socket.close();
}

async function startSpeechRecognition(referenceText) {
    stopSpeechRecognition();
    const context = meterContext;
    const stream = mediaStream;
    if (!stream || !context || !referenceText) {
        sendSpeechUpdate({ status: "Speech recognition could not start." });
        return;
    }

    const socket = new WebSocket("ws://127.0.0.1:8765/speech");
    const session = { socket };
    speechSession = session;

    function fail(status) {
        if (speechSession !== session) return;
        sendSpeechUpdate({ status });
        stopSpeechRecognition();
    }

    session.startTimeout = setTimeout(
        () => fail("Speech service took too long to start. Stop and try again."),
        12000
    );
    socket.onopen = () => {
        if (speechSession === session) {
            socket.send(JSON.stringify({ reference: referenceText }));
        }
    };
    socket.onmessage = event => {
        if (speechSession !== session) return;
        const update = JSON.parse(event.data);
        if (update.type === "ready") {
            session.ready = true;
            clearTimeout(session.startTimeout);
            sendSpeechUpdate({ status: "Listening for English speech…" });
        } else if (update.type === "error") {
            fail(update.status);
        } else if (update.type === "interim") {
            sendSpeechUpdate({ interim: update.text });
        } else if (update.type === "final") {
            sendSpeechUpdate({ transcript: update.text, assessedWords: update.words, interim: "" });
        }
    };
    socket.onerror = () => fail("Could not connect to the local speech server on port 8765.");
    socket.onclose = () => fail("The speech connection ended. Stop and try again.");

    try {
        await context.audioWorklet.addModule("pcm-capture.js");
        if (speechSession !== session) return;
        session.source = context.createMediaStreamSource(stream);
        session.processor = new AudioWorkletNode(context, "pcm-capture", {
            channelCount: 1,
            channelCountMode: "explicit"
        });
        session.mute = context.createGain();
        session.mute.gain.value = 0;
        session.source.connect(session.processor).connect(session.mute).connect(context.destination);
        session.processor.port.onmessage = ({ data }) => {
            if (speechSession !== session || !session.ready || socket.readyState !== WebSocket.OPEN) return;
            if (socket.bufferedAmount > 32000) {
                fail("Speech connection is too slow. Stop and try again.");
                return;
            }
            socket.send(data);
        };
    } catch {
        fail("Could not stream microphone audio.");
    }
}

async function startLevelMeter(stream) {
    const context = new AudioContext({ sampleRate: 16000 });
    meterContext = context;
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    await context.resume();

    if (meterContext !== context) {
        return;
    }

    meterTimer = setInterval(() => {
        analyser.getFloatTimeDomainData(samples);
        let sumOfSquares = 0;
        for (const sample of samples) {
            sumOfSquares += sample * sample;
        }

        const rms = Math.sqrt(sumOfSquares / samples.length);
        chrome.runtime.sendMessage({
            target: "background",
            type: "MIC_LEVEL",
            level: Math.min(1, rms * 8)
        }).catch(() => {});
    }, 100);
}


// Mikrofonu başlatan fonksiyon.
async function startMicrophone(referenceText) {

    if (mediaStream) {
        return;
    }
    const permission = await navigator.permissions.query({
        name: "microphone"
    }).catch(() => null);

    if (permission && permission.state !== "granted") {

        throw new DOMException(
            "Microphone permission required.",
            "NotAllowedError"
        );

    }
    mediaStream = await navigator.mediaDevices.getUserMedia({

        audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
        },

        video: false

    });


    startLevelMeter(mediaStream).catch(error => {
        console.warn("Microphone level meter unavailable:", error);
    });

    startSpeechRecognition(referenceText).catch(error => {
        sendSpeechUpdate({ status: error.message });
    });

    // Mikrofon bağlantısı beklenmedik şekilde kesilirse.
    mediaStream.getAudioTracks().forEach(track => {

        track.addEventListener("ended", () => {

            stopMicrophone();

            chrome.runtime.sendMessage({
                target: "background",
                type: "MIC_ENDED"
            }).catch(console.error);

        });

    });

}


// Mikrofonu tamamen kapatan fonksiyon.
function stopMicrophone() {
    try {
        stopSpeechRecognition();
    } catch (error) {
        console.warn("Could not abort speech recognition:", error);
    }

    clearInterval(meterTimer);
    meterTimer = null;

    if (meterContext) {
        meterContext.close().catch(() => {});
        meterContext = null;
    }

    if (mediaStream) {

        mediaStream.getTracks().forEach(track => {
            track.stop();
        });

        mediaStream = null;

    }

}


// Background dosyasından gelen mesajları dinliyoruz.
chrome.runtime.onMessage.addListener(

    (message, sender, sendResponse) => {

        if (message.target !== "audio-manager") {
            return;
        }


        if (message.type === "START_MICROPHONE") {

            startMicrophone(message.referenceText)
                .then(() => {

                    sendResponse({
                        success: true
                    });

                })
                .catch(error => {

                    sendResponse({
                        success: false,
                        error: error.name + ": " + error.message
                    });

                });

            return true;

        }


        if (message.type === "PAUSE_RECOGNITION" || message.type === "RESUME_RECOGNITION") {
            try {
                if (message.type === "PAUSE_RECOGNITION") {
                    stopSpeechRecognition();
                } else {
                    if (!mediaStream?.getAudioTracks().some(track => track.readyState === "live")) {
                        throw new Error("The microphone is off.");
                    }
                    startSpeechRecognition(message.referenceText).catch(error => {
                        sendSpeechUpdate({ status: error.message });
                    });
                }
                sendResponse({ success: true });
            } catch (error) {
                sendResponse({ success: false, error: error.message });
            }
            return;
        }

        if (message.type === "STOP_MICROPHONE") {

            stopMicrophone();

            sendResponse({
                success: true
            });

        }

    }

);


// Ses işleme sayfası kapanırsa mikrofonu durduruyoruz.
window.addEventListener("pagehide", stopMicrophone);