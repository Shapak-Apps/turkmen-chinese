# Lessons for download

Level 1 ships inside the app. Levels 2 and up live here. The app downloads them, checks them and keeps them on the phone, so after the download a level works without internet.

This folder is served as plain files from GitHub Pages: `https://shapak-apps.github.io/turkmen-chinese/`. It is not a website and people do not open it in a browser. Only the app reads it.

## Layout

```
manifest.json            the list the app reads first
levels/<id>/level.json   chapters with exercises, and their theory
levels/<id>/...          other files of the level, for example audio/ma1.mp3
```

`manifest.json`:

```json
{
  "formatVersion": 1,
  "levels": [
    {
      "id": 2,
      "title": "2-nji dereje",
      "version": 1,
      "files": [
        { "path": "level.json", "size": 123456, "sha256": "<64 hex characters>" },
        { "path": "audio/ma1.mp3", "size": 19456, "sha256": "<64 hex characters>" }
      ]
    }
  ]
}
```

- `id` is 2 or more. Level 1 is in the app.
- `version` goes up by one every time any file of the level changes. The app downloads a level again when its version is newer than the one on the phone.
- `files` lists every file in `levels/<id>/`, with its size in bytes and its sha256. Paths are relative to `levels/<id>/`, use `/`, and contain only letters, digits, `-` and `_`, with one dot before the extension.

`level.json` has `id` (the same as in the manifest), `chapters` (the same format as the chapters in `assets/data/course_content.json`) and `theory` (an object keyed by chapter id, the same format as `assets/data/theory_content.ts`).

The schemas are in `constants/lessonsSchema.ts`.

## Publishing

On every push to `main` that changes this folder, the workflow `.github/workflows/lessons-pages.yml` runs `lib/__tests__/lessons.test.ts` and publishes the folder only if it passes. The test checks the schemas, the size and sha256 of every file, and that no file is left out of `manifest.json`.
