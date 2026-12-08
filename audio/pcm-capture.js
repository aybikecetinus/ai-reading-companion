class PcmCapture extends AudioWorkletProcessor {
    constructor() {
        super();
        this.frameSize = 320;
        this.frame = new Int16Array(this.frameSize);
        this.offset = 0;
    }

    process(inputs) {
        const samples = inputs[0]?.[0];
        if (!samples) return true;

        for (const value of samples) {
            const sample = Math.max(-1, Math.min(1, value));
            this.frame[this.offset++] = sample < 0 ? sample * 32768 : sample * 32767;
            if (this.offset === this.frameSize) {
                const buffer = this.frame.buffer;
                this.port.postMessage(buffer, [buffer]);
                this.frame = new Int16Array(this.frameSize);
                this.offset = 0;
            }
        }
        return true;
    }
}

registerProcessor("pcm-capture", PcmCapture);
