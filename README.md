# Afterglow Studio

[Listen to the single](https://zephyruszorro.github.io/afterglow-studio/) · [Jump to the hook](https://zephyruszorro.github.io/afterglow-studio/?t=40)

An illustrated release page that doubles as a tool for the next single. Listeners can scrub the waveform, play chapters, share a timestamp and download the track or artwork. Producers can make a new page entirely in the browser.

![Afterglow cover showing a listener at a seaside railway station](cover.png)

## Run locally

Use Node.js 22 or later. No package installation, sign-in or API key is needed.

```sh
node server.mjs
```

Open http://127.0.0.1:4173/ in a modern browser. Serve the files over HTTP for export to work. For static hosting, publish the repository root.

## Make another release

1. Open **Studio editor**. Change the title, artist, date and notes. Replace the artwork and audio with files you can distribute.
2. Enter credits as `Role | Name` and optional links as `Label | https://example.org`, one per line.
3. Choose **Preview**. Replacement audio gets a new waveform and removes the original cue points.
4. Choose **Export HTML** and open the downloaded file. The standalone page includes the media and omits the editor. Sharing a timestamp requires a hosted page.

Drafts stay in the current tab and disappear on reload. Embedded media makes exports larger than the original files. An improvement for longer releases would be optional compressed streaming audio alongside the lossless download.

## Implementation and tests

- `release.js` holds the release data and precomputed waveform. `player.js` uses native audio and Canvas. Keyboard controls include Space for playback, M for mute and F for artwork mode.
- `studio.js` validates HTTPS links, decodes replacement audio with Web Audio and builds a clean HTML document with embedded assets. No uploaded media leaves the browser.
- Run `node --test check.test.mjs` to check scripts, DOM IDs, links, audio and cue points.
- Run `node synth.mjs` to regenerate the included 82-second stereo WAV from a seeded score. It synthesizes the instruments, waves and rail sounds without third-party samples.

Mira Coast and Lowlight are fictional demo names. Built with OpenAI Codex assistance for implementation, music synthesis and testing. The original illustration was generated with OpenAI Image Generation.
