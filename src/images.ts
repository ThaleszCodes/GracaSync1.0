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

const AVATAR_EDGE = 512;
const BANNER_EDGE = 1024;

async function prepareSquareImage(
  file: File,
  maxEdge: number,
  errorLabel: string,
): Promise<Prepared> {
  if (!EXTENSIONS[file.type])
    throw new Error("Use imagens nos formatos JPG, PNG ou WebP.");
  let source: ImageBitmap;
  try {
    source = await createImageBitmap(file);
  } catch {
    throw new Error("Não conseguimos abrir esta imagem. Tente outra.");
  }
  try {
    const side = Math.min(source.width, source.height);
    const sx = Math.floor((source.width - side) / 2);
    const sy = Math.floor((source.height - side) / 2);
    const target = Math.min(maxEdge, side);
    const canvas = document.createElement("canvas");
    canvas.width = target;
    canvas.height = target;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error(`Não foi possível preparar ${errorLabel}.`);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, sx, sy, side, side, 0, 0, target, target);
    const blob = await new Promise<Blob | null>((done) =>
      canvas.toBlob(done, "image/webp", 0.86),
    );
    if (!blob || blob.type !== "image/webp")
      throw new Error(`Seu navegador não conseguiu converter ${errorLabel} para WebP.`);
    return {
      blob,
      ext: "webp",
      type: "image/webp",
      width: target,
      height: target,
    };
  } finally {
    source.close();
  }
}

export async function prepareAvatar(file: File): Promise<Prepared> {
  return prepareSquareImage(file, AVATAR_EDGE, "a foto");
}

export async function prepareSquareBanner(file: File): Promise<Prepared> {
  return prepareSquareImage(file, BANNER_EDGE, "o banner");
}

export async function prepareBanner16x9(file: File): Promise<Prepared> {
  if (!EXTENSIONS[file.type])
    throw new Error("Use imagens nos formatos JPG, PNG ou WebP.");
  let source: ImageBitmap;
  try {
    source = await createImageBitmap(file);
  } catch {
    throw new Error("Não conseguimos abrir esta imagem. Tente outra.");
  }
  try {
    const targetRatio = 16 / 9;
    const srcRatio = source.width / source.height;
    let sw = source.width;
    let sh = source.height;
    let sx = 0;
    let sy = 0;
    if (srcRatio > targetRatio) {
      sw = Math.floor(source.height * targetRatio);
      sx = Math.floor((source.width - sw) / 2);
    } else if (srcRatio < targetRatio) {
      sh = Math.floor(source.width / targetRatio);
      sy = Math.floor((source.height - sh) / 2);
    }
    const width = Math.min(1280, sw);
    const height = Math.round(width / targetRatio);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Não foi possível preparar o banner 16:9.");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((done) =>
      canvas.toBlob(done, "image/webp", 0.86),
    );
    if (!blob || blob.type !== "image/webp")
      throw new Error("Seu navegador não conseguiu converter o banner 16:9 para WebP.");
    return {
      blob,
      ext: "webp",
      type: "image/webp",
      width,
      height,
    };
  } finally {
    source.close();
  }
}
