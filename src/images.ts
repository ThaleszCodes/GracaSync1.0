// Client-side image preparation for uploads.
// Keeps the original bytes when they are already screen-sized and light;
// otherwise re-encodes to WebP (visually lossless, far lighter) at a
// resolution that still covers retina displays, plus a small feed thumbnail.
const MAX_EDGE = 2048;
const THUMB_EDGE = 560;
const KEEP_ORIGINAL_BYTES = 400 * 1024;
const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export type Prepared = {
  blob: Blob;
  ext: string;
  type: string;
  width: number;
  height: number;
};

async function render(
  source: ImageBitmap,
  edge: number,
  quality: number,
  type: string,
): Promise<{ blob: Blob; width: number; height: number } | null> {
  const scale = Math.min(1, edge / Math.max(source.width, source.height));
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((done) =>
    canvas.toBlob(done, type, quality),
  );
  if (!blob) return null;
  return { blob, width, height };
}

const from = (
  data: { blob: Blob; width: number; height: number },
  type: string,
  ext: string,
): Prepared => ({
  blob: data.blob,
  ext,
  type,
  width: data.width,
  height: data.height,
});

export async function prepareImage(
  file: File,
): Promise<{ main: Prepared; thumb: Prepared }> {
  if (!EXTENSIONS[file.type])
    throw new Error("Use imagens nos formatos JPG, PNG ou WebP.");
  let source: ImageBitmap;
  try {
    source = await createImageBitmap(file);
  } catch {
    throw new Error("Não conseguimos abrir esta imagem. Tente outra.");
  }
  try {
    const original: Prepared = {
      blob: file,
      ext: EXTENSIONS[file.type],
      type: file.type,
      width: source.width,
      height: source.height,
    };
    const fitsScreen =
      source.width <= MAX_EDGE && source.height <= MAX_EDGE;
    // Already light and screen-sized: keep every original pixel untouched.
    if (fitsScreen && file.size <= KEEP_ORIGINAL_BYTES) {
      const small =
        (await render(source, THUMB_EDGE, 0.75, "image/webp")) || null;
      return {
        main: original,
        thumb: small
          ? from(small, "image/webp", "webp")
          : original,
      };
    }
    const webp = await render(source, MAX_EDGE, 0.9, "image/webp");
    const jpg = webp ? null : await render(source, MAX_EDGE, 0.88, "image/jpeg");
    const pick = webp || jpg;
    let main = pick
      ? from(pick, webp ? "image/webp" : "image/jpeg", webp ? "webp" : "jpg")
      : original;
    // A re-encode only makes sense when it is actually lighter.
    if (pick && pick.blob.size >= file.size) main = original;
    const small = await render(source, THUMB_EDGE, 0.75, "image/webp");
    return {
      main,
      thumb: small ? from(small, "image/webp", "webp") : main,
    };
  } finally {
    source.close();
  }
}
