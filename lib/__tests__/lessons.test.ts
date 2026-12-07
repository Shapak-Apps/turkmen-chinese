import { afterAll, describe, expect, it } from "@jest/globals";
import { createHash } from "crypto";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { THEORY_DATA } from "@/assets/data/theory_content";
import courseData from "@/assets/data/course_content.json";
import {
  LevelPackageSchema,
  ManifestSchema,
  RelativePathSchema,
  TheoryChapterSchema,
} from "@/constants/lessonsSchema";

// Checks a lessons folder the way the Pages workflow does before it publishes:
// the manifest and every level.json match the schemas, every listed file exists
// with the listed size and sha256, and no file is left out of the manifest.
function checkLessonsDir(root: string): string[] {
  const errors: string[] = [];
  const parsed = ManifestSchema.safeParse(JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8")));
  if (!parsed.success) return [`manifest.json: ${parsed.error.message}`];

  const levelsDir = path.join(root, "levels");
  const folders = fs.existsSync(levelsDir) ? fs.readdirSync(levelsDir) : [];
  for (const folder of folders) {
    if (!parsed.data.levels.some((l) => String(l.id) === folder)) errors.push(`levels/${folder} is not in manifest.json`);
  }

  for (const level of parsed.data.levels) {
    const dir = path.join(levelsDir, String(level.id));
    for (const file of level.files) {
      const full = path.join(dir, file.path);
      if (!fs.existsSync(full)) {
        errors.push(`level ${level.id}: ${file.path} is missing`);
        continue;
      }
      const bytes = fs.readFileSync(full);
      if (bytes.length !== file.size) errors.push(`level ${level.id}: ${file.path} size ${bytes.length}, manifest says ${file.size}`);
      const sha = createHash("sha256").update(bytes).digest("hex");
      if (sha !== file.sha256) errors.push(`level ${level.id}: ${file.path} sha256 does not match`);
    }
    const listed = new Set(level.files.map((f) => f.path));
    for (const rel of listFiles(dir)) {
      if (!listed.has(rel)) errors.push(`level ${level.id}: ${rel} is not in manifest.json`);
    }
    const levelJson = path.join(dir, "level.json");
    if (fs.existsSync(levelJson)) {
      const pkg = LevelPackageSchema.safeParse(JSON.parse(fs.readFileSync(levelJson, "utf8")));
      if (!pkg.success) errors.push(`level ${level.id}: level.json: ${pkg.error.message}`);
      else if (pkg.data.id !== level.id) errors.push(`level ${level.id}: level.json has id ${pkg.data.id}`);
    }
  }
  return errors;
}

function listFiles(dir: string, prefix = ""): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? listFiles(path.join(dir, entry.name), `${prefix}${entry.name}/`)
      : [`${prefix}${entry.name}`]
  );
}

it("lessons/ is valid", () => {
  expect(checkLessonsDir(path.join(__dirname, "../../lessons"))).toEqual([]);
});

it("the theory schema accepts all of level 1", () => {
  for (const [id, chapter] of Object.entries(THEORY_DATA)) {
    const result = TheoryChapterSchema.safeParse(chapter);
    expect({ id, ok: result.success }).toEqual({ id, ok: true });
  }
});

describe("relative paths", () => {
  it.each(["level.json", "audio/ma1.mp3", "hanzi/data-2.json"])("accepts %s", (p) => {
    expect(RelativePathSchema.safeParse(p).success).toBe(true);
  });
  it.each(["/level.json", "../level.json", "audio/../../x.mp3", "audio\\ma1.mp3", "audio/", "level", "a b.json"])(
    "rejects %s",
    (p) => {
      expect(RelativePathSchema.safeParse(p).success).toBe(false);
    }
  );
});

describe("a sample level", () => {
  // Built from chapter 1 of level 1, so the sample uses the real exercise and theory format.
  const pkg = {
    id: 2,
    chapters: [{ ...courseData.chapters[1], id: 1 }],
    theory: { "1": THEORY_DATA[1] },
  };

  const created: string[] = [];
  afterAll(() => created.forEach((root) => fs.rmSync(root, { recursive: true, force: true })));

  function writeSample(mutate?: (dir: string) => void): string {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "lessons-"));
    created.push(root);
    const dir = path.join(root, "levels", "2");
    fs.mkdirSync(path.join(dir, "audio"), { recursive: true });
    const levelJson = Buffer.from(JSON.stringify(pkg));
    const audio = Buffer.from([0x49, 0x44, 0x33, 0x04]);
    fs.writeFileSync(path.join(dir, "level.json"), levelJson);
    fs.writeFileSync(path.join(dir, "audio", "ma1.mp3"), audio);
    const entry = (p: string, b: Buffer) => ({ path: p, size: b.length, sha256: createHash("sha256").update(b).digest("hex") });
    const manifest = {
      formatVersion: 1,
      levels: [{ id: 2, title: "2-nji dereje", version: 1, files: [entry("level.json", levelJson), entry("audio/ma1.mp3", audio)] }],
    };
    fs.writeFileSync(path.join(root, "manifest.json"), JSON.stringify(manifest));
    mutate?.(dir);
    return root;
  }

  it("passes the check", () => {
    expect(checkLessonsDir(writeSample())).toEqual([]);
  });

  it("fails when a file changes after the manifest was written", () => {
    const errors = checkLessonsDir(writeSample((dir) => fs.writeFileSync(path.join(dir, "audio", "ma1.mp3"), "changed")));
    expect(errors).toEqual([
      "level 2: audio/ma1.mp3 size 7, manifest says 4",
      "level 2: audio/ma1.mp3 sha256 does not match",
    ]);
  });

  it("fails when a file is not listed in the manifest", () => {
    const errors = checkLessonsDir(writeSample((dir) => fs.writeFileSync(path.join(dir, "audio", "ma2.mp3"), "x")));
    expect(errors).toEqual(["level 2: audio/ma2.mp3 is not in manifest.json"]);
  });
});
