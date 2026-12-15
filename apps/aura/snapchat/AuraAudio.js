// Aura: listens to the mic and drives the glow material.
// @input Asset.AudioTrackAsset micAudio
// @input Asset.Material glow

var SAMPLE_RATE = 44100;
var mic = script.micAudio.control;
mic.sampleRate = SAMPLE_RATE;
mic.start();

var frame = new Float32Array(mic.maxFrameSize);
var low = 0;   // follows everything under ~150 Hz
var mid = 0;   // follows everything under ~2000 Hz
var A_LOW = 1 - Math.exp(-2 * Math.PI * 150 / SAMPLE_RATE);
var A_MID = 1 - Math.exp(-2 * Math.PI * 2000 / SAMPLE_RATE);

var peaks = [0.02, 0.02, 0.02];
var levels = [0, 0, 0];
var history = [];
var beatAge = 10;

script.createEvent("UpdateEvent").bind(function () {
    var dt = getDeltaTime();
    beatAge += dt;

    var n = mic.getAudioFrame(frame).x;
    if (n > 0) {
        var sum = [0, 0, 0];
        for (var i = 0; i < n; i++) {
            var s = frame[i];
            low += A_LOW * (s - low);
            mid += A_MID * (s - mid);
            var parts = [low, mid - low, s - mid];
            for (var b = 0; b < 3; b++) sum[b] += parts[b] * parts[b];
        }

        var bass = 0;
        for (var k = 0; k < 3; k++) {
            var rms = Math.sqrt(sum[k] / n);
            if (k === 0) bass = rms;
            // Scale to the recent peak, so quiet rooms and loud stages both move.
            peaks[k] = Math.max(rms, peaks[k] * 0.995, 0.01);
            levels[k] += (Math.pow(rms / peaks[k], 2) - levels[k]) * 0.5;
        }

        var avg = 0;
        for (var h = 0; h < history.length; h++) avg += history[h];
        avg /= history.length || 1;
        // 0.34 s minimum gap keeps pulses under 3 per second (photosensitivity).
        if (bass > 0.02 && bass > avg * 1.3 && beatAge > 0.34) beatAge = 0;
        history.push(bass);
        if (history.length > 40) history.shift();
    }

    var pass = script.glow.mainPass;
    pass.Bass = levels[0];
    pass.Mids = levels[1];
    pass.Highs = levels[2];
    pass.BeatAge = beatAge;
});
