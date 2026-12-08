// HTML elementlerini tanımlıyoruz.

const startButton = document.getElementById("startMicrophone");
const stopButton = document.getElementById("stopMicrophone");

const statusText = document.getElementById("microphoneStatus");

const audioLevel = document.getElementById("audioLevel");
const levelText = document.getElementById("levelText");


// Ses işlemlerinde kullanacağımız değişkenler.

let mediaStream = null;
let audioContext = null;
let analyser = null;
let levelTimer = null;


// Mikrofonu başlatma fonksiyonu.

async function startMicrophone() {

    startButton.disabled = true;

    statusText.textContent =
        "Requesting microphone access...";

    try {

        // Kullanıcıdan mikrofon izni istiyoruz.

        mediaStream =
            await navigator.mediaDevices.getUserMedia({

                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                },

                video: false

            });


        // Ses işleme ortamını oluşturuyoruz.

        audioContext = new AudioContext();

        await audioContext.resume();


        // Mikrofonu ses işleme ortamına bağlıyoruz.

        const source =
            audioContext.createMediaStreamSource(mediaStream);


        // Ses analiz aracını oluşturuyoruz.

        analyser = audioContext.createAnalyser();

        analyser.fftSize = 2048;

        source.connect(analyser);


        // Mikrofon bağlantısı kesilirse sistemi durduruyoruz.

        mediaStream.getAudioTracks().forEach(track => {

            track.addEventListener("ended", () => {

                stopMicrophone();

                statusText.textContent =
                    "Microphone disconnected.";

            });

        });


        // Arayüzün durumunu güncelliyoruz.

        statusText.textContent =
            "Microphone is listening...";

        stopButton.disabled = false;


        // Ses seviyesini düzenli olarak ölçüyoruz.

        levelTimer = setInterval(updateAudioLevel, 80);


    } catch (error) {

        console.error("Microphone error:", error);

        stopMicrophone();

        statusText.textContent =
            "Microphone error: " + error.name;

    }

}


// Ses seviyesini hesaplama fonksiyonu.

function updateAudioLevel() {

    if (!analyser) {
        return;
    }

    const data = new Float32Array(analyser.fftSize);

    analyser.getFloatTimeDomainData(data);


    let sum = 0;

    for (let i = 0; i < data.length; i++) {

        sum += data[i] * data[i];

    }


    const rms = Math.sqrt(sum / data.length);


    const level = Math.min(
        100,
        Math.round(rms * 400)
    );


    audioLevel.value = level;

    levelText.textContent = level + "%";

}


// Mikrofonu durdurma fonksiyonu.

function stopMicrophone() {

    if (levelTimer !== null) {

        clearInterval(levelTimer);

        levelTimer = null;

    }


    // Mikrofonun bütün ses kanallarını durduruyoruz.

    if (mediaStream) {

        mediaStream.getTracks().forEach(track => {

            track.stop();

        });

        mediaStream = null;

    }


    // Ses işleme ortamını kapatıyoruz.

    if (audioContext) {

        audioContext.close().catch(console.error);

        audioContext = null;

    }


    analyser = null;


    // Arayüzü başlangıç durumuna getiriyoruz.

    audioLevel.value = 0;

    levelText.textContent = "0%";

    statusText.textContent = "Microphone is off.";

    startButton.disabled = false;

    stopButton.disabled = true;

}


// Butonlara fonksiyonları bağlıyoruz.

startButton.addEventListener("click", startMicrophone);

stopButton.addEventListener("click", stopMicrophone);


// Test sayfasından ayrılınca mikrofonu durduruyoruz.

window.addEventListener("pagehide", stopMicrophone);