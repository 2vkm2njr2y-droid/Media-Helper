# Ningran Media Player

[中文](README.md) | [English](README_EN.md)

Ningran Media Player is a local media viewer for Windows. It lets you browse videos, images, audio files, and PDFs in one application.

## Download and install

1. Open the project's [Releases](https://github.com/2vkm2njr2y-droid/Media-Helper/releases) page.
2. Download the latest `Ningran-Media-Player-version-Setup.exe` installer.
3. Run the installer, then select your language and installation folder.

Each release also includes a `SHA256SUMS.txt` file that you can use to verify the downloaded installer.

## Features

- Lists supported videos, images, audio files, and PDFs in the selected folder without scanning subfolders.
- Filters files by media type and automatically opens the first item when you switch categories.
- Plays video with pause, mute, fullscreen, and timeline preview controls.
- Displays images with double-click zoom, left-button dragging while zoomed, mouse-wheel navigation, and Ctrl + mouse-wheel zooming.
- Automatically continues to the next audio file when playback ends.
- Displays PDFs with continuous page navigation, an outline, and text search.
- Provides a bilingual Simplified Chinese and English installer with desktop and Start menu shortcuts.

Supported formats include MP4, MKV, AVI, MOV, WebM, M4V, JPG, JPEG, PNG, GIF, WebP, BMP, SVG, MP3, WAV, FLAC, M4A, AAC, OGG, and PDF. Playback of some video and audio files depends on the codecs supported by the system.

## Run from source

Install Node.js and pnpm first, then run the following commands in the project directory:

```powershell
pnpm install
pnpm start
```

## Build the Windows installer

```powershell
pnpm install
pnpm build
```

The installer is generated in `installer/1.0.3`. This directory contains build output and is not committed to the source repository.

## Main source files

- `main.js`: application windows, menus, and file-opening behavior.
- `preload.js`: secure connection between the application page and local features.
- `renderer.js`, `index.html`, and `style.css`: player interface and interactions.
- `register-media.ps1` and `unregister-media.ps1`: add and remove Windows file-opening options.
- `build/installer.nsh`: installer configuration.

## Current version

v1.0.3
