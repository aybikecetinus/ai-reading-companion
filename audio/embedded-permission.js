async function requestPermission() {

    const token = new URLSearchParams(
        window.location.search
    ).get("token");

    // Önce gerçekten maskottan gelen bir istek
    // olup olmadığını doğruluyoruz.
    const authorization = await chrome.runtime.sendMessage({
        target: "background",
        type: "CLAIM_EMBEDDED_PERMISSION",
        token: token
    });

    if (!authorization?.success) {
        return;
    }

    let granted = false;
    let errorMessage = "";

    try {

        const stream =
            await navigator.mediaDevices.getUserMedia({
                audio: true,
                video: false
            });

        // Burada yalnızca izin alıyoruz.
        // Asıl dinlemeyi Audio Manager yapacak.
        stream.getTracks().forEach(track => {
            track.stop();
        });

        granted = true;

    } catch (error) {

        errorMessage = error.name + ": " + error.message;

    }

    // İzin sonucunu Background'a bildiriyoruz.
    await chrome.runtime.sendMessage({
        target: "background",
        type: "EMBEDDED_PERMISSION_RESULT",
        token: token,
        granted: granted,
        error: errorMessage
    });

}

requestPermission().catch(console.error);