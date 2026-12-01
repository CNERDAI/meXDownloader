# meXDownloader

Download and transcribe public X videos you own or have permission to use. Paste a public X or Twitter video post and select **Find video**. For posts with several clips, use the **Video clip** picker.

[Open meXDownloader](https://mexdownloader.cnerd.ai/) · [Example X post by Rainmaker1973](https://x.com/Rainmaker1973/status/2127356976665620787/video/1)

![meXDownloader with all four toolbar shortcuts and the example post](docs/images/x-downloader.png)

## Use the app

- Download MP4, WebM, MP3, or M4A. Use **Details only** to collect the post text, video metadata, and transcript without saving a media file.
- **Captions first** uses source captions when available and otherwise transcribes the audio with whisper.cpp. **Always transcribe audio** generates a fresh transcript. You can choose the spoken language.
- The **Library** keeps your clips and transcript exports in this browser. Copy or save results in TXT, Markdown, or JSON. Your browser manages downloaded media files.
- The toolbar icons and upper-left menu switch between YouTube, Facebook, LinkedIn, and X. Each app has its own Library and Settings.

## Run locally

Install Node.js 22+ and FFmpeg, then run:

```sh
npm ci
npm run dev:full
```

Open <http://127.0.0.1:3030>. The development API uses port 3031. For local audio transcription, install whisper.cpp and set `WHISPER_BINARY` and `WHISPER_MODEL`. The optional multilingual Tiny model enables spoken-language detection at several points in longer clips. See [.env.example](.env.example).

## Self-host with Docker

```sh
cp .env.example .env
npm ci
npm run build
docker compose up -d --build
```

The Docker service binds to loopback on port 3030. It includes FFmpeg, checksum-verified yt-dlp, and whisper.cpp. Deploy behind an HTTPS reverse proxy or tunnel with capacity-appropriate request limits.

## Checks

Run `npm run lint`, `npm test`, and `npm run build`. With the app running, `npm run smoke:download` checks the example link and actual file delivery. Set `SMOKE_VIDEO_URL`, `SMOKE_FORMAT`, or `SMOKE_DETAILS=1` to exercise other cases.

[MIT License](LICENSE). Developed by CNerd dba of LandWorks Services LLC by Michael Kintner.
