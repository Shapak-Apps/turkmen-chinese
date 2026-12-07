import { z } from "zod";
import { ChapterSchema } from "./courseDataSchema";

// Downloadable levels: level 2 and up. Level 1 ships inside the app.
// The files live in lessons/ and are served from GitHub Pages; lessons/README.md
// describes the layout. The app downloads them, checks them with these schemas
// and the sha256 of every file, and keeps them on the phone.

// Theory of one chapter. Same shape as TheoryChapter in assets/data/theory_content.ts.
const TheoryWordSchema = z.object({
  hanzi: z.string(),
  pinyin: z.string(),
  translation: z.string(),
});

const DialogueLineSchema = TheoryWordSchema.extend({ speaker: z.string() });

export const TheoryChapterSchema = z.object({
  introduction: z.string(),
  vocabulary: z.array(TheoryWordSchema),
  grammar: z.array(
    z.object({
      title: z.string(),
      explanation: z.string(),
      examples: z.array(TheoryWordSchema),
    })
  ),
  dialogues: z.array(z.object({ title: z.string(), lines: z.array(DialogueLineSchema) })),
  tips: z.array(z.string()),
});

// A file path inside a level folder, for example "level.json" or "audio/ma1.mp3".
// Every part is letters, digits, "-" or "_", and only the last part has one dot,
// so a path cannot start with "/" or step out of the folder with "..".
export const RelativePathSchema = z
  .string()
  .regex(/^([A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.[A-Za-z0-9]+$/, "not a plain relative path");

export const FileEntrySchema = z.object({
  path: RelativePathSchema,
  size: z.number().int().positive(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/, "sha256 must be 64 lowercase hex characters"),
});

export const LevelEntrySchema = z.object({
  id: z.number().int().min(2),
  title: z.string().min(1),
  version: z.number().int().min(1),
  files: z
    .array(FileEntrySchema)
    .min(1)
    .refine((files) => files.some((f) => f.path === "level.json"), "a level needs level.json")
    .refine((files) => new Set(files.map((f) => f.path)).size === files.length, "a file is listed twice"),
});

// lessons/manifest.json: the list the app reads first.
export const ManifestSchema = z.object({
  formatVersion: z.literal(1),
  levels: z
    .array(LevelEntrySchema)
    .refine((levels) => new Set(levels.map((l) => l.id)).size === levels.length, "a level id is listed twice"),
});

// lessons/levels/<id>/level.json: chapters with exercises (same format as level 1)
// and their theory, keyed by chapter id.
export const LevelPackageSchema = z
  .object({
    id: z.number().int().min(2),
    chapters: z.array(ChapterSchema).min(1),
    theory: z.record(z.string(), TheoryChapterSchema),
  })
  .refine(
    (pkg) => Object.keys(pkg.theory).every((key) => pkg.chapters.some((c) => String(c.id) === key)),
    "theory has a chapter id that is not in chapters"
  );

export type Manifest = z.infer<typeof ManifestSchema>;
export type LevelEntry = z.infer<typeof LevelEntrySchema>;
export type LevelPackage = z.infer<typeof LevelPackageSchema>;
