# Afterglow Studio

[Listen to the single](https://zephyruszorro.github.io/afterglow-studio/) · [Jump to the hook](https://zephyruszorro.github.io/afterglow-studio/?t=48)

Three songs share a one-page release template. Select [Afterglow](https://zephyruszorro.github.io/afterglow-studio/), [Driftwood](https://zephyruszorro.github.io/afterglow-studio/?song=driftwood) or [Blue Hour](https://zephyruszorro.github.io/afterglow-studio/?song=bluehour). Use the main player for volume and four presets. Open **Soundscape** to mix waves, rain and night air. Song changes keep the mix and volume. Share a song or a specific moment. Tap the sky for a shooting star. Pause motion or use your system’s reduced-motion setting.

**Try the production workflow** — open **Studio editor → Promo kit → Generate teaser** to hear a 15-second cut from the selected track. The browser renders a WAV from the original song with fades, without sending files to a server.

![Afterglow cover showing a listener at a seaside railway station](cover.png)

## Run locally

Use Node.js 22 or later. No package installation, sign-in or API key is needed.

```sh
node server.mjs
```

Open http://127.0.0.1:4173/ in a modern browser. Serve the files over HTTP for export to work. For static hosting, publish the repository root.

## Make another release

1. Open **Studio editor**. Replace the title, artist, release date, notes and media. Choose a PNG, JPEG or WebP up to 6 MB and a WAV or MP3 up to 25 MB. Use music and art you have permission to distribute. Scene-specific lighting and wildlife switch off for custom art.
2. Enter credits as `Role | Name` and optional links as `Label | https://example.org`, one per line. **Chapters** takes entries like `0:00 | Intro`. A new track clears old cues.
3. Choose **Preview**. **Save draft** replaces one local slot in IndexedDB, including media. Reloading returns to the public release. Select **Load draft** inside the editor to continue.
4. **Promo kit** exports release text and 15, 30 or 60-second WAV excerpts. Clips stop at the end of the recording. The listening room mix never changes the source audio.
5. **Export HTML** embeds the selected song, artwork and listener controls into a single file. Open it directly or deploy it as index.html. Timestamp sharing requires an HTTP(S) page.

## Implementation and tests

- `release.js` holds the release data and precomputed waveform. `envelope.js` measures stereo energy in three frequency bands 25 times per second, including on imported tracks. `player.js` uses native audio and Canvas. Keyboard controls include Space for playback, M for mute and F for artwork mode. Use the arrow keys on the waveform for five-second jumps, or hold Shift for one-second steps.
- `scene.js` simulates the wind in the loose strands of hair, reflections, moving lights and birds. These details follow the crop of the original illustration. `sound.js` synthesizes additional weather locally with Web Audio.
- `studio.js` validates HTTPS links, decodes replacement audio with Web Audio and builds a clean HTML document with embedded assets. The editor uses the files you supply and never uploads them. There is no AI generation endpoint.
- Run `node --test check.test.mjs` for fourteen checks covering scripts, markup, links, cues, WAV encoding, waveform data and standalone playback code.
- Run `node synth.mjs`, `node synth.mjs driftwood` or `node synth.mjs bluehour` to regenerate each stereo WAV and its waveform. The original uses an 80 BPM station chime. The two companion scores in `scores.mjs` are a 60 BPM guitar waltz and a 72 BPM flute piece. They share a seeded synthesizer with no third-party samples.

**Trade-off.** Self-contained exports work offline but embedded audio increases file size. A next step would be compressed previews for mobile and multiple named project slots.

Mira Coast and Lowlight are fictional demo names. Built with OpenAI Codex assistance for implementation, music synthesis and testing. The original illustration was generated with OpenAI Image Generation.
