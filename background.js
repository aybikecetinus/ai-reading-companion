const OFFSCREEN_PATH = "audio/offscreen.html";


// İşlemlerin aynı anda birbirine karışmasını önlüyoruz.
let operationQueue = Promise.resolve();

function runInOrder(operation) {

    const result = operationQueue.then(operation);

    operationQueue = result.catch(() => {});

    return result;

}


// Offscreen sayfasının açık olup olmadığını kontrol ediyoruz.
async function hasOffscreenDocument() {

    const contexts = await chrome.runtime.getContexts({

        contextTypes: ["OFFSCREEN_DOCUMENT"],

        documentUrls: [
            chrome.runtime.getURL(OFFSCREEN_PATH)
        ]

    });

    return contexts.length > 0;

}


// Offscreen sayfasını oluşturuyoruz.
async function createOffscreenDocument() {

    if (await hasOffscreenDocument()) {
        return;
    }

    await chrome.offscreen.createDocument({

        url: OFFSCREEN_PATH,

        reasons: ["USER_MEDIA"],

        justification:
            "Capture microphone audio during English reading practice."

    });

}


// Aktif mikrofon oturumunun hangi sekmeye ait olduğunu alıyoruz.
async function getOwnerTab() {

    const result = await chrome.storage.session.get(
        "ownerTabId"
    );

    return result.ownerTabId;

}


// Mikrofonu kapatıyoruz.
async function stopMicrophone(tabId) {

    const ownerTabId = await getOwnerTab();

    if (ownerTabId === undefined) {
        return;
    }

    // Başka bir sekmenin oturumunu yanlışlıkla kapatmıyoruz.
    if (tabId !== undefined && tabId !== ownerTabId) {
        return;
    }


    if (await hasOffscreenDocument()) {

        try {

            await chrome.runtime.sendMessage({

                target: "audio-manager",
                type: "STOP_MICROPHONE"

            });

        } catch (error) {

            console.error("Audio stop error:", error);

        }

        // Ses işleme sayfasını da kapatıyoruz.
        await chrome.offscreen.closeDocument();

    }


    await chrome.storage.session.remove("ownerTabId");


    // Maskota mikrofonun kapandığını bildiriyoruz.
    await chrome.tabs.sendMessage(ownerTabId, {

        target: "mascot",
        type: "MIC_STOPPED"

    }).catch(() => {});

}


// Mikrofonu başlatıyoruz.
async function startMicrophone(tabId, referenceText) {

    // Aynı anda yalnızca bir okuma oturumuna izin veriyoruz.
    await stopMicrophone();

    const tab = await chrome.tabs.get(tabId);

    if (!tab.active) {
        throw new Error("Reading tab is not active.");
    }

    await chrome.storage.session.set({
        ownerTabId: tabId
    });

    try {

        await createOffscreenDocument();

        const response = await chrome.runtime.sendMessage({

            target: "audio-manager",
            type: "START_MICROPHONE",
            referenceText

        });

        if (!response?.success) {

            throw new Error(
                response?.error || "Microphone could not be started."
            );

        }

    } catch (error) {

        await stopMicrophone(tabId);

        throw error;

    }

}


// Maskottan ve Audio Manager'dan gelen mesajları yönetiyoruz.
chrome.runtime.onMessage.addListener(

    (message, sender, sendResponse) => {

        if (message.target !== "background") {
            return;
        }

        if (message.type === "MIC_LEVEL" || message.type === "MIC_SPEECH") {
            const validUpdate = message.type === "MIC_LEVEL"
                ? Number.isFinite(message.level) && message.level >= 0 && message.level <= 1
                : typeof message.transcript === "string" ||
                    typeof message.interim === "string" || typeof message.status === "string";

            if (sender.url === chrome.runtime.getURL(OFFSCREEN_PATH) && validUpdate) {
                getOwnerTab().then(tabId => {
                    if (tabId !== undefined) {
                        return chrome.tabs.sendMessage(tabId, {
                            target: "mascot",
                            type: message.type,
                            level: message.level,
                            transcript: message.transcript,
                            assessedWords: message.assessedWords,
                            interim: message.interim,
                            status: message.status
                        }, { frameId: 0 });
                    }
                }).catch(() => {});
            }
            return;
        }

        let operation;


        if (
            message.type === "START_MICROPHONE" &&
            sender.tab?.id !== undefined
        ) {

            operation = () => startMicrophone(sender.tab.id, message.referenceText);

        } else if (
            message.type === "ARM_EMBEDDED_PERMISSION" &&
            sender.tab?.id !== undefined &&
            sender.frameId === 0
        ) {

            operation = async () => {

                const tabId = sender.tab.id;

                const tab = await chrome.tabs.get(tabId);

                if (!tab.active) {
                    throw new Error("Reading tab is not active.");
                }

                if (
                    typeof message.token !== "string" ||
                    message.token.length !== 36
                ) {
                    throw new Error("Invalid permission token.");
                }

                const key = "micPermission:" + tabId;

                await chrome.storage.session.set({
                    [key]: {
                        token: message.token,
                        expires: Date.now() + 120000,
                        frameId: null
                    }
                });

            };

        } else if (
            (
                message.type === "CLAIM_EMBEDDED_PERMISSION" ||
                message.type === "EMBEDDED_PERMISSION_RESULT"
            ) &&
            sender.tab?.id !== undefined &&
            sender.frameId > 0
        ) {

            operation = async () => {

                const expectedUrl = chrome.runtime.getURL(
                    "audio/embedded-permission.html"
                ) + "?token=" + message.token;

                if (sender.url !== expectedUrl) {
                    throw new Error("Invalid permission page.");
                }

                const tabId = sender.tab.id;
                const key = "micPermission:" + tabId;

                const result = await chrome.storage.session.get(key);
                const request = result[key];

                if (
                    !request ||
                    request.token !== message.token ||
                    Date.now() > request.expires
                ) {
                    throw new Error("Permission request expired.");
                }

                if (message.type === "CLAIM_EMBEDDED_PERMISSION") {

                    if (request.frameId !== null) {
                        throw new Error("Permission request already used.");
                    }

                    const tab = await chrome.tabs.get(tabId);

                    if (!tab.active) {
                        throw new Error("Reading tab is not active.");
                    }

                    request.frameId = sender.frameId;

                    await chrome.storage.session.set({
                        [key]: request
                    });

                } else {

                    if (request.frameId !== sender.frameId) {
                        throw new Error("Invalid permission frame.");
                    }

                    await chrome.storage.session.remove(key);

                    await chrome.tabs.sendMessage(
                        tabId,
                        {
                            target: "mascot",
                            type: "EMBEDDED_PERMISSION_RESULT",
                            token: message.token,
                            granted: message.granted === true,
                            error: message.error
                        },
                        { frameId: 0 }
                    );

                }

            };

        } else if (
            ["PAUSE_RECOGNITION", "RESUME_RECOGNITION"].includes(message.type) &&
            sender.tab?.id !== undefined &&
            sender.frameId === 0
        ) {
            operation = async () => {
                if (await getOwnerTab() !== sender.tab.id) {
                    throw new Error("The reading session is no longer active.");
                }
                const response = await chrome.runtime.sendMessage({
                    target: "audio-manager",
                    type: message.type,
                    referenceText: message.referenceText
                });
                if (!response?.success) {
                    throw new Error(response?.error || "Could not change speech recognition state.");
                }
            };
        } else if (
            message.type === "STOP_MICROPHONE" &&
            sender.tab?.id !== undefined
        ) {

            operation = () => stopMicrophone(sender.tab.id);

        } else if (
            message.type === "MIC_ENDED" &&
            sender.url === chrome.runtime.getURL(OFFSCREEN_PATH)
        ) {

            operation = () => stopMicrophone();

        } else {

            return;

        }


        runInOrder(operation)
            .then(() => {

                sendResponse({
                    success: true
                });

            })
            .catch(error => {

                sendResponse({
                    success: false,
                    error: error.message
                });

            });

        return true;

    }

);


// Okuma sekmesi kapatılırsa mikrofonu durduruyoruz.
chrome.tabs.onRemoved.addListener(tabId => {

    runInOrder(
        () => stopMicrophone(tabId)
    ).catch(console.error);

});


// Okuma sekmesi yenilenirse veya başka sayfaya giderse.
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {

    if (changeInfo.status === "loading") {

        runInOrder(
            () => stopMicrophone(tabId)
        ).catch(console.error);

    }

});


// Kullanıcı başka bir sekmeye geçerse mikrofonu kapatıyoruz.
chrome.tabs.onActivated.addListener(({ tabId }) => {

    runInOrder(async () => {

        const ownerTabId = await getOwnerTab();

        if (
            ownerTabId !== undefined &&
            ownerTabId !== tabId
        ) {

            await stopMicrophone(ownerTabId);

        }

    }).catch(console.error);

});