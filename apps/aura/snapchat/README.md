# Aura Snapchat Lens

Snapchat calls filters like this a **Lens**. It is assembled in Snap's free **Lens Studio** app; these two files supply the code. About 20–30 minutes the first time. Menu names can differ a little between Lens Studio versions.

## 1. Set up
1. Install Lens Studio from https://ar.snap.com/lens-studio and sign in with your Snapchat account.
2. Start a new blank project.

## 2. Add the pieces (Asset Browser, **+** button)
1. **Segmentation Texture**: choose body/person (it works on both cameras better than portrait-only).
2. **Audio From Microphone** (an audio track asset).
3. **Script**: import `AuraAudio.js`.

## 3. Make the glow material
1. Add a new **empty Graph material** and open it in the Material Editor.
2. Add a **Code Node** and paste in all of `AuraGlow.glsl`.
3. Add a **Texture 2D Object Parameter**, set its Script Name to `Mask`, assign the segmentation texture, and connect it to `Mask`.
4. Add four **Float Parameter** nodes with Script Names `Bass`, `Mids`, `Highs`, `BeatAge` and connect each to the matching input.
5. Connect `Result` to the shader's final color output.
6. In the material settings, set **Blend Mode** to **Normal** (so the camera shows through).

## 4. Put it on screen
1. In the Scene Hierarchy add a **Screen Image**, set Stretch Mode to fill the screen, and assign the glow material.
2. Add an empty scene object, attach `AuraAudio.js`, and drag in the microphone audio and the glow material.

## 5. Test and publish
1. Preview in Lens Studio, then use **Send to Snapchat** / pair your phone and try it with loud music, front and rear camera, photo and video.
2. Name it (working name: Aura), add an icon, and press **Publish Lens**. Snap reviews it before it goes live, then you get a link and Snapcode for flyers.

## If something is off
- Glow upside down or offset: check the segmentation texture is the one assigned to `Mask`.
- Whole screen tinted: the mask is inverted or missing.
- No movement: check the microphone asset is assigned on the script, and test on the phone rather than only in preview.
- Error naming `Bass`/`BeatAge`: a parameter's Script Name does not match exactly.

## Differs from the web version
No vibration, and sharing is Snapchat's own capture button.
