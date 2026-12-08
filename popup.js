const testButton = document.getElementById("testButton");
const statusText = document.getElementById("status");

const getTextButton = document.getElementById("getTextButton");
const selectedTextArea = document.getElementById("selectedText");

const toggleMascotButton = document.getElementById(
    "toggleMascotButton"
);


// İlk test butonu
testButton.addEventListener("click", function() {
    statusText.textContent = "AI Reading Companion is working!";
});


// Seçili metni alma butonu
getTextButton.addEventListener("click", async function() {

    statusText.textContent = "Reading selected text...";

    try {

        // Aktif Chrome sekmesini buluyoruz.
        const [tab] = await chrome.tabs.query({
            active: true,
            currentWindow: true
        });

        if (!tab || !tab.id) {
            throw new Error("Active tab could not be found.");
        }

        // Aktif web sayfasındaki seçili metni alıyoruz.
        const results = await chrome.scripting.executeScript({

            target: {
                tabId: tab.id
            },

            func: () => {
                return window.getSelection()?.toString().trim() || "";
            }

        });

        // Dönen metni alıyoruz.
        const text = results[0]?.result || "";

        if (text === "") {
            statusText.textContent = "Please select some text first.";
            selectedTextArea.value = "";
            return;
        }

        // Metni ekranda gösteriyoruz.
        selectedTextArea.value = text;

        statusText.textContent = "Text successfully received!";

    } catch (error) {

        console.error("Error:", error);

        statusText.textContent = "Could not read selected text.";

    }

});

// AI maskotunu gösterme / gizleme butonu
toggleMascotButton.addEventListener("click", async function() {

    statusText.textContent = "Opening AI mascot...";

    try {

        const [tab] = await chrome.tabs.query({
            active: true,
            currentWindow: true
        });

        if (!tab || !tab.id) {
            throw new Error("Active tab could not be found.");
        }

        // Maskot kodumuzu aktif web sayfasına ekliyoruz.
        await chrome.scripting.executeScript({

            target: {
                tabId: tab.id
            },

            files: [
                "content/content.js"
            ]

        });

        statusText.textContent =
            "AI mascot display updated!";

    } catch (error) {

        console.error("Mascot error:", error);

        statusText.textContent =
            "Could not display AI mascot.";

    }

});

// Start Reading butonunu tanımlıyoruz.
const startReadingButton = document.getElementById(
    "startReadingButton"
);


// Start Reading butonunun çalışma mantığı.
startReadingButton.addEventListener("click", async function () {

    statusText.textContent = "Preparing reading session...";

    try {

        // Aktif Chrome sekmesini buluyoruz.
        const [tab] = await chrome.tabs.query({
            active: true,
            currentWindow: true
        });

        if (!tab || !tab.id) {
            throw new Error("Active tab could not be found.");
        }


        // Web sayfasındaki metni ve maskot durumunu kontrol ediyoruz.
        const results = await chrome.scripting.executeScript({

            target: {
                tabId: tab.id
            },

            func: () => {

                return {
                    text: window.getSelection()?.toString().trim() || "",

                    mascotExists: Boolean(
                        document.getElementById(
                            "ai-reading-companion-host"
                        )
                    )
                };

            }

        });


        const pageInfo = results[0].result;

        // Önce popup'taki metni, yoksa sayfadaki seçimi kullanıyoruz.
        const text = pageInfo.text.trim();


        // Metin seçilip seçilmediğini kontrol ediyoruz.
        if (!text) {

    // Popup içerisindeki eski metni temizliyoruz.
    selectedTextArea.value = "";

    statusText.textContent =
        "Please select a text before starting.";


    // Maskot açıksa içerisindeki eski metni temizliyoruz.
    if (pageInfo.mascotExists) {

        await chrome.scripting.executeScript({

            target: {
                tabId: tab.id
            },

            func: async () => {

                const mascotHost = document.getElementById(
                    "ai-reading-companion-host"
                );

                if (!mascotHost || !mascotHost.shadowRoot) {
                    return;
                }

                await mascotHost.arcStopListening();

                const shadow = mascotHost.shadowRoot;

                const referenceSection = shadow.getElementById(
                    "referenceSection"
                );

                const referenceTextArea = shadow.getElementById(
                    "referenceText"
                );


                // Eski referans metni temizliyoruz.
                referenceTextArea.textContent = "";


                // Referans metin bölümünü tekrar gizliyoruz.
                referenceSection.hidden = true;


                // Maskotun durum mesajını güncelliyoruz.
                shadow.querySelector(".status").textContent =
                    "● Please select a text to start reading.";

            }

        });

    }

    return;

}

        selectedTextArea.value = text;


        // Maskot açık değilse oluşturuyoruz.
        if (!pageInfo.mascotExists) {

            await chrome.scripting.executeScript({

                target: {
                    tabId: tab.id
                },

                files: [
                    "content/content.js"
                ]

            });

        }


        // Seçilen metni maskota gönderiyoruz.
        await chrome.scripting.executeScript({

            target: {
                tabId: tab.id
            },

            args: [text],

            func: async (referenceText) => {

                const mascotHost = document.getElementById(
                    "ai-reading-companion-host"
                );

                if (!mascotHost || !mascotHost.shadowRoot) {
                    throw new Error("Mascot could not be found.");
                }

                await mascotHost.arcStopListening();
                
                const shadow = mascotHost.shadowRoot;

                const referenceSection = shadow.getElementById(
                    "referenceSection"
                );

                const referenceTextArea = shadow.getElementById(
                    "referenceText"
                );

                // Metni maskotun içine yerleştiriyoruz.
                referenceTextArea.textContent = referenceText;

                // Gizli olan metin bölümünü gösteriyoruz.
                referenceSection.hidden = false;

                // Maskotun durum mesajını güncelliyoruz.
                shadow.querySelector(".status").textContent =
                    "● Text received. Ready to practice!";

            }

        });


        statusText.textContent =
            "Reading session prepared!";

    } catch (error) {

        console.error("Reading session error:", error);

        statusText.textContent =
            "Could not prepare reading session.";

    }

});

const microphoneTestButton = document.getElementById(
    "microphoneTestButton"
);

microphoneTestButton.addEventListener("click", function () {

    chrome.tabs.create({

        url: chrome.runtime.getURL(
            "audio/microphone-test.html"
        )

    });

});