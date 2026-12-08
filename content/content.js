(async function () {

    // Maskotun daha önce oluşturulup oluşturulmadığını kontrol ediyoruz.
    const existingMascot = document.getElementById(
        "ai-reading-companion-host"
    );

    // Maskot zaten varsa kaldırıyoruz.
    if (existingMascot) {

       await existingMascot.arcClose();
       return;

    }

    // Yeni maskot kapsayıcısı oluşturuyoruz.
    const mascotHost = document.createElement("div");

    mascotHost.id = "ai-reading-companion-host";

    // Maskotun sayfadaki konumu.
    mascotHost.style.position = "fixed";
    mascotHost.style.right = "20px";
    mascotHost.style.bottom = "20px";
    mascotHost.style.zIndex = "2147483647";

    // Shadow DOM oluşturuyoruz.
    const shadow = mascotHost.attachShadow({
        mode: "open"
    });

    // Maskotun tasarımı.
    shadow.innerHTML = `

        <style>

            * {
                box-sizing: border-box;
                font-family: Arial, sans-serif;
            }

            .card {
                width: 290px;
                background: white;
                border: 1px solid #dbe3f0;
                border-radius: 18px;
                overflow: hidden;
                box-shadow: 0 8px 30px rgba(0,0,0,0.15);
                color: #243b64;
            }

            .header {
                display: flex;
                align-items: center;
                gap: 10px;
                padding: 14px;
                background: #edf2ff;
            }

            .avatar {
                width: 44px;
                height: 44px;
                border-radius: 50%;
                background: white;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 25px;
            }

            .avatar {
                transition: transform 120ms ease-out;
            }

            .avatar[data-listening] {
                transform: scale(calc(1 + var(--mic-level, 0) * 0.18));
            }

            #micLevel {
                width: 100%;
                height: 8px;
                accent-color: #287c46;
            }

            @media (prefers-reduced-motion: reduce) {
                .avatar[data-listening] {
                    transition: none;
                    transform: none;
                }
            }

            .title {
                flex: 1;
            }

            .title strong {
                display: block;
                font-size: 14px;
            }

            .title span {
                font-size: 11px;
                color: #718096;
            }

            .close-button {
                border: none;
                background: transparent;
                font-size: 22px;
                cursor: pointer;
                color: #52627a;
            }

            .content {
                padding: 16px;
            }

            .message {
                font-size: 13px;
                line-height: 1.5;
                margin: 0 0 14px;
            }

            .status {
                background: #edf7ef;
                color: #287c46;
                padding: 10px;
                border-radius: 8px;
                font-size: 12px;
            }

            .footer {
                margin-top: 12px;
                font-size: 10px;
                color: #8a94a6;
            }
            
            .reference-title {
                font-size: 10px;
                font-weight: bold;
                color: #718096;
                letter-spacing: 1px;
                margin-bottom: 8px;
            }

            .reference-text {
                background: #f5f7fb;
                border: 1px solid #dbe3f0;
                border-radius: 8px;
                padding: 12px;
                font-size: 13px;
                line-height: 1.6;
                max-height: 150px;
                overflow-y: auto;
                overflow-wrap: anywhere;
                white-space: pre-wrap;
            }

            .reading-preview {
                background: #eaf0fb;
                border-radius: 3px;
            }

            .reading-match {
                background: #d7f3de;
                border-radius: 3px;
            }

            #speechStatus, #speechTranscript, .speech-notice {
                font-size: 12px;
                margin: 6px 0;
                overflow-wrap: anywhere;
            }

            #referenceSection {
                margin-bottom: 14px;
            }

            .microphone-section {
                margin-top: 14px;
                padding-top: 12px;
                border-top: 1px solid #dbe3f0;
            }

            #micStatus {
                font-size: 12px;
                color: #52627a;
                margin-bottom: 10px;
            }

            .microphone-section button {
                display: block;
                width: 100%;
                padding: 10px;
                margin-top: 7px;
                border: none;
                border-radius: 8px;
                color: white;
                cursor: pointer;
                font-size: 12px;
            }

            #startListeningButton {
                background: #3457a5;
            }

            #stopListeningButton {
                background: #dc2626;
            }

            .microphone-section button:disabled {
                opacity: 0.4;
                cursor: not-allowed;
            }

        </style>

        <div class="card">

            <div class="header">

                <div class="avatar">
                    🦉
                </div>

                <div class="title">
                    <strong>AI Reading Companion</strong>
                    <span>Your personal AI tutor</span>
                </div>

                <button class="close-button" aria-label="Close">
                    ×
                </button>

            </div>

            <div class="content">

                <p class="message">
                    Hello! I'm here to help you practice English.
                    Let's read something together!
                </p>

                <div id="referenceSection" hidden>

                    <div class="reference-title">
                        REFERENCE TEXT
                    </div>

                    <div id="referenceText" class="reference-text">
                    </div>

                </div>

                <div class="status">
                    ● Ready when you are
                </div>

                <div class="microphone-section">

                    <div id="micStatus" aria-live="polite">
                        Microphone is off.
                    </div>

                    <progress id="micLevel" aria-label="Microphone input level"
                        max="1" value="0" hidden></progress>

                    <div id="speechFeedback" hidden>
                        <p id="speechStatus"></p>
                        <p id="speechTranscript"></p>
                    </div>
                    <p class="speech-notice">Audio and the selected text are sent to Azure Speech during practice.</p>

                    <button id="startListeningButton">
                        🎙 Start Listening
                    </button>

                    <button id="stopListeningButton" disabled>
                        Stop Listening
                    </button>

            </div>

                <div class="footer">
                    Your reading companion is ready.
                </div>

            </div>

        </div>

    `;

    // X butonuna tıklandığında maskotu kaldırıyoruz.
    shadow.querySelector(".close-button").addEventListener(
        "click",
        async function () {

            try {
                await mascotHost.arcClose();
            } 
            catch (error) 
            {
                console.error("Error closing mascot:", error);
            }
        }
    );

    // Mikrofon arayüzündeki elementleri alıyoruz.
    const startListeningButton = shadow.getElementById(
        "startListeningButton"
    );

    const stopListeningButton = shadow.getElementById(
        "stopListeningButton"
    );

    const micStatus = shadow.getElementById("micStatus");


    // Mikrofonun görsel durumunu güncelliyoruz.
    const micLevel = shadow.getElementById("micLevel");
    const avatar = shadow.querySelector(".avatar");

    const speechFeedback = shadow.getElementById("speechFeedback");
    const speechStatus = shadow.getElementById("speechStatus");
    const speechTranscript = shadow.getElementById("speechTranscript");
    const referenceArea = shadow.getElementById("referenceText");
    let readingWords = [];
    let nextWordIndex = 0;
    let previewedWords = [];
    let lastFinalTranscript = "";
    let correctionPhase = "reading";
    let correctionEpoch = 0;
    let correctionTarget = null;
    let correctionExample = null;

    function wordsIn(text) {
        return text.matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu);
    }

    function normalizeWord(word) {
        return word.normalize("NFKC").toLowerCase().replaceAll("’", "'");
    }

    function prepareReadingProgress(text) {
        cancelCorrection();
        nextWordIndex = 0;
        previewedWords = [];
        lastFinalTranscript = "";
        readingWords = [];
        const fragment = document.createDocumentFragment();
        let offset = 0;

        for (const match of wordsIn(text)) {
            fragment.append(text.slice(offset, match.index));
            const span = document.createElement("span");
            span.textContent = match[0];
            fragment.append(span);
            readingWords.push({ word: normalizeWord(match[0]), span, offset: match.index });
            offset = match.index + match[0].length;
        }
        fragment.append(text.slice(offset));
        referenceArea.replaceChildren(fragment);
        speechFeedback.hidden = false;
        speechStatus.textContent = "Starting speech recognition…";
        speechTranscript.textContent = "";
    }

    function showInterimTranscript(transcript) {
        clearReadingPreview();
        speechTranscript.textContent = transcript
            ? "Hearing: " + transcript
            : lastFinalTranscript ? "Heard: " + lastFinalTranscript : "";

        if (correctionPhase !== "reading") {
            return;
        }

        for (const match of wordsIn(transcript)) {
            const entry = readingWords[nextWordIndex + previewedWords.length];
            if (entry?.word !== normalizeWord(match[0])) {
                break;
            }
            entry.span.classList.add("reading-preview");
            previewedWords.push(entry.span);
        }
    }

    function clearReadingPreview() {
        for (const span of previewedWords) {
            span.classList.remove("reading-preview");
        }
        previewedWords = [];
    }

    function matchTranscript(transcript) {
        clearReadingPreview();
        lastFinalTranscript = transcript;
        speechTranscript.textContent = "Heard: " + transcript;
        const spokenWords = Array.from(wordsIn(transcript), match => normalizeWord(match[0]));

        for (let index = 0; index < spokenWords.length; index++) {
            const word = spokenWords[index];
            if (readingWords[nextWordIndex]?.word !== word) {
                // Skip a short gap only when two consecutive words align.
                const limit = Math.min(nextWordIndex + 4, readingWords.length);
                let candidate = nextWordIndex + 1;
                while (candidate < limit && !(
                    readingWords[candidate]?.word === word &&
                    readingWords[candidate + 1]?.word === spokenWords[index + 1] &&
                    spokenWords[index + 1] !== undefined
                )) {
                    candidate++;
                }
                if (candidate >= limit) {
                    continue;
                }
                nextWordIndex = candidate;
            }
            markReadingWord(nextWordIndex);
            nextWordIndex++;
        }
    }

    function markReadingWord(index) {
        const entry = readingWords[index];
        entry.span.classList.add("reading-match");
    }

    function cancelCorrection() {
        correctionEpoch++;
        correctionPhase = "reading";
        correctionTarget = null;
        if (correctionExample) {
            correctionExample.cancel();
        }
    }

    function playCorrectionSpeech(text) {
        return new Promise((resolve, reject) => {
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = "en-US";
            utterance.rate = 0.9;

            function finish(error) {
                clearTimeout(timeout);
                correctionExample = null;
                utterance.onend = null;
                utterance.onerror = null;
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            }

            const timeout = setTimeout(() => {
                correctionExample.cancel();
            }, 12000);

            correctionExample = {
                cancel() {
                    finish(new Error("The spoken example was interrupted."));
                    window.speechSynthesis.cancel();
                }
            };
            utterance.onend = () => finish();
            utterance.onerror = () => {
                finish(new Error("The spoken example could not play."));
            };

            try {
                window.speechSynthesis.speak(utterance);
            } catch (error) {
                finish(error);
            }
        });
    }

    async function speakDuringCorrection(text, nextPhase, status) {
        const epoch = ++correctionEpoch;
        correctionPhase = "speaking";
        showInterimTranscript("");
        speechStatus.textContent = status;

        try {
            await sendMicrophoneCommand("PAUSE_RECOGNITION");
            if (epoch !== correctionEpoch) return;

            await playCorrectionSpeech(text);
            if (epoch !== correctionEpoch) return;

            const reference = nextPhase === "repeat" ? correctionTarget.word : remainingReference();
            if (reference) {
                await sendMicrophoneCommand("RESUME_RECOGNITION", reference);
            }
            if (epoch !== correctionEpoch) return;

            correctionPhase = nextPhase;
            speechStatus.textContent = nextPhase === "repeat"
                ? "Repeat: " + correctionTarget.word + "."
                : "Continue reading.";
            if (nextPhase === "reading") {
                correctionTarget = null;
            }
        } catch (error) {
            if (epoch !== correctionEpoch) return;

            correctionPhase = "reading";
            correctionTarget = null;
            speechStatus.textContent = error.message;
            const reference = remainingReference();
            if (reference) {
                await sendMicrophoneCommand("RESUME_RECOGNITION", reference).catch(() => {});
            }
        }
    }

    function promptForRepeat() {
        const word = correctionTarget.word;
        return speakDuringCorrection(
            "Let's pause and say that word again. " + word + ". Please repeat: " + word + ".",
            "repeat",
            "Paused at “" + word + "”."
        );
    }

    function remainingReference() {
        const entry = readingWords[nextWordIndex];
        return entry ? referenceArea.textContent.slice(entry.offset) : "";
    }

    function isClearPronunciationIssue(assessment) {
        return assessment.error === "Mispronunciation" &&
            assessment.accuracy <= 50 &&
            assessment.lowestPhoneme <= 35;
    }

    function handleReadingTranscript(message) {
        if (correctionPhase === "speaking") return;
        const words = message.assessedWords ?? [];

        if (correctionPhase === "repeat") {
            const [heard] = words;
            if (words.length === 1 && normalizeWord(heard.word) === correctionTarget.word &&
                heard.error === "None" && heard.accuracy >= 75) {
                markReadingWord(correctionTarget.index);
                nextWordIndex = correctionTarget.index + 1;
                void speakDuringCorrection("Nice! Keep reading.", "reading", "Nice! Keep reading.");
            } else if (words.length === 1 && normalizeWord(heard.word) === correctionTarget.word &&
                isClearPronunciationIssue(heard)) {
                void promptForRepeat();
            } else {
                speechStatus.textContent = "Please repeat just the word “" + correctionTarget.word + "”.";
            }
            return;
        }

        const offset = nextWordIndex;
        const candidateOffset = words.findIndex((heard, index) => {
            const expected = readingWords[offset + index];
            const previous = words[index - 1];
            const next = words[index + 1];
            return expected && previous && next &&
                normalizeWord(heard.word) === expected.word &&
                normalizeWord(previous.word) === readingWords[offset + index - 1].word &&
                normalizeWord(next.word) === readingWords[offset + index + 1]?.word &&
                isClearPronunciationIssue(heard);
        });

        if (candidateOffset !== -1) {
            const index = offset + candidateOffset;
            for (let matched = offset; matched < index; matched++) {
                if (normalizeWord(words[matched].word) === readingWords[matched].word) {
                    markReadingWord(matched);
                }
            }
            nextWordIndex = index;
            correctionTarget = { index, word: readingWords[index].word };
            void promptForRepeat();
            return;
        }
        matchTranscript(message.transcript);
    }

    function updateMicrophoneUI(isListening, message) {
        if (!isListening) {
            clearReadingPreview();
        }
        micLevel.hidden = !isListening;
        avatar.toggleAttribute("data-listening", isListening);
        if (!isListening) {
            micLevel.value = 0;
            avatar.style.removeProperty("--mic-level");
        }

        startListeningButton.disabled = isListening;

        stopListeningButton.disabled = !isListening;

        micStatus.textContent = message;

    }


    // Background dosyasına mesaj gönderen yardımcı fonksiyon.
    async function sendMicrophoneCommand(type, referenceText) {

        const response = await chrome.runtime.sendMessage({

            target: "background",
            type,
            referenceText

        });

        if (!response?.success) {

            throw new Error(
                response?.error || "Microphone operation failed."
            );

        }

    }

    let listeningAttempt = 0;
    let starting = false;
    let cancelPermissionRequest = null;


    // Mevcut sayfanın içinde mikrofon izni istiyoruz.
    async function requestPermissionInPage(attempt) {

        const token = crypto.randomUUID();

        const response = await chrome.runtime.sendMessage({
            target: "background",
            type: "ARM_EMBEDDED_PERMISSION",
            token: token
        });

        if (!response?.success) {
            throw new Error(
                response?.error || "Could not prepare permission."
            );
        }

        if (
            attempt !== listeningAttempt ||
            !mascotHost.isConnected
        ) {
            throw new Error("Permission request cancelled.");
        }

        return new Promise((resolve, reject) => {

            const iframe = document.createElement("iframe");

            iframe.setAttribute("allow", "microphone");
            iframe.setAttribute("title", "Microphone Permission");

            iframe.style.width = "100%";
            iframe.style.height = "45px";
            iframe.style.border = "none";
            iframe.style.background = "white";

            iframe.src = chrome.runtime.getURL(
                "audio/embedded-permission.html"
            ) + "?token=" + token;

            let finished = false;

            function finish(error) {

                if (finished) {
                    return;
                }

                finished = true;

                clearTimeout(timer);

                chrome.runtime.onMessage.removeListener(
                    onPermissionResult
                );

                iframe.remove();

                cancelPermissionRequest = null;

                if (error) {
                    reject(error);
                } else {
                    resolve();
                }

            }

            function onPermissionResult(
                message,
                sender,
                sendResponse
            ) {

                if (
                    message.target !== "mascot" ||
                    message.type !== "EMBEDDED_PERMISSION_RESULT" ||
                    message.token !== token
                ) {
                    return;
                }

                if (message.granted) {
                    finish();
                } else {
                    finish(new Error(
                        message.error || "Permission denied."
                    ));
                }

                sendResponse({ success: true });

            }

            const timer = setTimeout(() => {

                finish(new Error(
                    "Microphone permission request timed out."
                ));

            }, 120000);

            cancelPermissionRequest = () => {

                finish(new Error(
                    "Permission request cancelled."
                ));

            };

            chrome.runtime.onMessage.addListener(
                onPermissionResult
            );

            shadow.querySelector(
                ".microphone-section"
            ).appendChild(iframe);

        });

    }
    
    // Mikrofonu başlatıyoruz.
    async function startListening() {

        if (starting) {
            return;
        }

        const referenceText = shadow.getElementById(
            "referenceText"
        ).textContent.trim();

        if (!referenceText) {

            micStatus.textContent =
                "Please select a text and press Start Reading first.";

            return;

        }

        prepareReadingProgress(referenceText);
        starting = true;

        const attempt = ++listeningAttempt;

        startListeningButton.disabled = true;
        stopListeningButton.disabled = false;

        micStatus.textContent = "Starting microphone...";

        try {

            try {

                // Önce mevcut izinle mikrofonu açmayı deniyoruz.
                await sendMicrophoneCommand("START_MICROPHONE", referenceText);

            } catch (error) {

                if (!error.message.includes("NotAllowedError")) {
                    throw error;
                }

                if (attempt !== listeningAttempt) {
                    return;
                }

                micStatus.textContent =
                    "Please allow microphone access.";

                // Bulunduğumuz sayfada izin istiyoruz.
                await requestPermissionInPage(attempt);

                if (
                    attempt !== listeningAttempt ||
                    !mascotHost.isConnected ||
                    document.hidden
                ) {
                    return;
                }

                micStatus.textContent =
                    "Permission granted. Starting microphone...";

                // Tekrar butona basmaya gerek kalmadan
                // mikrofonu otomatik olarak başlatıyoruz.
                await sendMicrophoneCommand("START_MICROPHONE", referenceText);

            }

            if (attempt !== listeningAttempt) {
                return;
            }

            updateMicrophoneUI(
                true,
                "● Microphone is listening..."
            );

        } catch (error) {

            if (attempt !== listeningAttempt) {
                return;
            }

            speechFeedback.hidden = true;
            updateMicrophoneUI(
                false,
                "Microphone error: " + error.message
            );

        } finally {

            if (attempt === listeningAttempt) {
                starting = false;
            }

        }

    }


    // Mikrofonu kapatıyoruz.
    async function stopListening() {
        cancelCorrection();

        const attempt = ++listeningAttempt;

        starting = false;

        if (cancelPermissionRequest) {
            cancelPermissionRequest();
        }

        micLevel.hidden = true;
        speechFeedback.hidden = true;
        micLevel.value = 0;
        avatar.removeAttribute("data-listening");
        avatar.style.removeProperty("--mic-level");

        startListeningButton.disabled = true;
        stopListeningButton.disabled = true;

        try {

            await sendMicrophoneCommand("STOP_MICROPHONE");

            if (attempt !== listeningAttempt) {
                return;
            }

            updateMicrophoneUI(
                false,
                "Microphone is off."
            );

        } catch (error) {

            if (attempt === listeningAttempt) {

                micStatus.textContent =
                    "Could not confirm microphone stopped: " +
                    error.message;

                stopListeningButton.disabled = false;

            }

            throw error;

        }

    }

    // Butonları fonksiyonlara bağlıyoruz.
    startListeningButton.addEventListener("click", event => {

        if (event.isTrusted) {
            startListening();
        }

    });

    stopListeningButton.addEventListener("click", () => {

        stopListening().catch(console.error);

    });


    // Background mikrofonu otomatik kapatırsa arayüzü güncelliyoruz.
    function onMicrophoneMessage(message) {
        if (message.target !== "mascot") {
            return;
        }

        if (message.type === "MIC_SPEECH" && (starting || !micLevel.hidden)) {
            if (typeof message.status === "string" && correctionPhase === "reading") {
                speechStatus.textContent = message.status;
            }
            if (message.transcript) {
                handleReadingTranscript(message);
            }
            if (typeof message.interim === "string" && correctionPhase === "reading") {
                showInterimTranscript(message.interim);
            }
            return;
        }

        if (message.type === "MIC_LEVEL" && !micLevel.hidden) {
            micLevel.value = message.level;
            avatar.style.setProperty("--mic-level", String(message.level));
            return;
        }

        if (
            !starting && message.type === "MIC_STOPPED"
        ) {
            cancelCorrection();

            updateMicrophoneUI(
                false,
                "Microphone is off."
            );
            speechFeedback.hidden = true;

        }

    }

    chrome.runtime.onMessage.addListener(onMicrophoneMessage);

    function onVisibilityChange() {

    if (document.hidden && starting) {
        stopListening().catch(console.error);
    }

}

    document.addEventListener(
        "visibilitychange",
        onVisibilityChange
    );


    // Diğer eklenti işlemlerinin mikrofonu durdurabilmesi için.
    mascotHost.arcStopListening = stopListening;


    // Maskotu güvenli şekilde kapatan fonksiyon.
    mascotHost.arcClose = async function () {

        await stopListening();

        chrome.runtime.onMessage.removeListener(
            onMicrophoneMessage
        );

        document.removeEventListener(
            "visibilitychange",
            onVisibilityChange
        );

        mascotHost.remove();

    };

    // Maskotu web sayfasına ekliyoruz.
    document.documentElement.appendChild(mascotHost);


})();