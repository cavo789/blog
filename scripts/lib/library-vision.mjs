// The two local models behind `library`: an Ollama vision model that describes and classifies
// an image, and rembg (in a container) that cuts a sticker out of its background. Nothing here
// leaves the machine, and nothing costs anything.

import { spawnSync } from "node:child_process";
import sharp from "sharp";
import { CATEGORIES, KINDS } from "./library-index.mjs";

export const OLLAMA_URL = process.env.OLLAMA_URL || "http://172.17.0.1:11434";
// `code-quality` (qwen3.8 27B) declares the `vision` capability, and it is already the model
// the `questions` bench chose for its French. Thinking OFF: measured 7–14 s per image with
// keywords as good as anyone would type; this is a description, not a reasoning task.
export const LIBRARY_MODEL = process.env.LIBRARY_MODEL || "code-quality:latest";

const SCHEMA = {
  type: "object",
  properties: {
    kind: { type: "string", enum: KINDS },
    category: { type: "string", enum: CATEGORIES },
    slug: { type: "string" },
    title_en: { type: "string" },
    title_fr: { type: "string" },
    description_en: { type: "string" },
    description_fr: { type: "string" },
    keywords_en: { type: "array", items: { type: "string" } },
    keywords_fr: { type: "array", items: { type: "string" } },
  },
  required: [
    "kind",
    "category",
    "slug",
    "title_en",
    "title_fr",
    "description_en",
    "description_fr",
    "keywords_en",
    "keywords_fr",
  ],
};

const PROMPT = `You catalogue the image library of a technical blogger whose mascot is a cartoon meerkat.
Describe the image so it can be found later by a keyword search, in English AND in French.

- kind: "sticker" = one character (or a small group) with no real scene behind it, usable as a chat
  sticker once its background is removed; "scene" = an illustration with a meaningful setting;
  "comic" = several panels or a joke built on text bubbles; "photo" = a real photograph;
  "wallpaper" = a wide background image.
- category: the main THEME. birthday (birthdays, cakes, candles), celebrations (other parties,
  awards, national days), holidays (vacation, summer, travel), sport, work (office, meetings,
  deadlines, teamwork), coding (programming, code review, Docker, Linux), ai (artificial
  intelligence, chatbots, quotas), reactions (an emotion or a gesture: happy, confused, tired…),
  movies (parody of a film or a series), people (real people), wallpapers, other.
- slug: 2 to 6 English words, lowercase, separated by dashes, that NAME this exact image.
- titles: short. descriptions: one or two sentences; quote any visible text verbatim.
- keywords: 8 to 15 per language — every animal species by name (meerkat, lemur, llama…), the
  objects, the action, the emotion, the theme, and the important words written in the image.`;

export async function ollamaReady() {
  try {
    const res = await fetch(`${OLLAMA_URL}/api/show`, {
      method: "POST",
      body: JSON.stringify({ model: LIBRARY_MODEL }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok)
      return `model ${LIBRARY_MODEL} is not installed in Ollama (${OLLAMA_URL})`;
    const info = await res.json();
    if (!info.capabilities?.includes("vision")) {
      return `model ${LIBRARY_MODEL} has no vision capability — set LIBRARY_MODEL to one that has`;
    }
    return null;
  } catch {
    return `Ollama is not answering at ${OLLAMA_URL} — start it, or set OLLAMA_URL`;
  }
}

const clean = (list) => [
  ...new Set((list ?? []).map((k) => String(k).trim().toLowerCase()).filter(Boolean)),
];

export async function describe(buffer) {
  // 1024 px is plenty to read a meerkat's mood and the text in a bubble, and keeps inference fast.
  const image = await sharp(buffer)
    .flatten({ background: "#ffffff" })
    .resize(1024, 1024, { fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer();
  const res = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: LIBRARY_MODEL,
      stream: false,
      think: false,
      format: SCHEMA,
      options: { temperature: 0.2 },
      messages: [{ role: "user", content: PROMPT, images: [image.toString("base64")] }],
    }),
  });
  if (!res.ok) throw new Error(`Ollama returned HTTP ${res.status}: ${await res.text()}`);
  const data = JSON.parse((await res.json()).message?.content ?? "{}");
  return {
    ...data,
    kind: KINDS.includes(data.kind) ? data.kind : "scene",
    category: CATEGORIES.includes(data.category) ? data.category : "other",
    keywords_en: clean(data.keywords_en),
    keywords_fr: clean(data.keywords_fr),
    model: LIBRARY_MODEL,
  };
}

// rembg, fed by stdin and answering on stdout — never a bind mount: from this devcontainer,
// `docker run -v` resolves paths on the HOST (the DooD trap). The model (~176 MB) is kept in a
// named volume so only the very first cutout downloads it.
export const REMBG_IMAGE = process.env.REMBG_IMAGE || "danielgatis/rembg:latest";

export function removeBackground(buffer) {
  const run = spawnSync(
    "docker",
    [
      "run",
      "--rm",
      "-i",
      "-v",
      "rembg-models:/root/.rembg",
      REMBG_IMAGE,
      "i",
      "-m",
      "isnet-anime",
      "-",
      "-",
    ],
    { input: buffer, maxBuffer: 256 * 1024 * 1024 },
  );
  if (run.status !== 0 || !run.stdout?.length) {
    throw new Error(
      `rembg failed: ${run.stderr?.toString().split("\n").filter(Boolean).pop() ?? run.error}`,
    );
  }
  return run.stdout;
}
