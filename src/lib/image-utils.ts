// Image helpers: client-side compression and download

const MAX_DIM = 1600;
const TARGET_QUALITY = 0.85;
const TARGET_MAX_BYTES = 1_400_000; // ~1.4 MB after base64

const dataUrlBytes = (dataUrl: string) => {
  const i = dataUrl.indexOf(",");
  const b64 = i >= 0 ? dataUrl.slice(i + 1) : dataUrl;
  return Math.floor((b64.length * 3) / 4);
};

const readAsDataUrl = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

export async function compressImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Not an image");
  // GIFs / SVGs: keep as-is when small
  if (file.type === "image/gif" || file.type === "image/svg+xml") {
    if (file.size < TARGET_MAX_BYTES) return readAsDataUrl(file);
  }

  const original = await readAsDataUrl(file);
  const img = await loadImage(original);

  let { width, height } = img;
  const scale = Math.min(1, MAX_DIM / Math.max(width, height));
  width = Math.round(width * scale);
  height = Math.round(height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return original;
  ctx.drawImage(img, 0, 0, width, height);

  let quality = TARGET_QUALITY;
  let out = canvas.toDataURL("image/jpeg", quality);
  // step down quality if still too big
  while (dataUrlBytes(out) > TARGET_MAX_BYTES && quality > 0.4) {
    quality -= 0.1;
    out = canvas.toDataURL("image/jpeg", quality);
  }
  // last resort: shrink further
  if (dataUrlBytes(out) > TARGET_MAX_BYTES) {
    const c2 = document.createElement("canvas");
    c2.width = Math.round(width * 0.7);
    c2.height = Math.round(height * 0.7);
    c2.getContext("2d")?.drawImage(img, 0, 0, c2.width, c2.height);
    out = c2.toDataURL("image/jpeg", 0.75);
  }
  return out;
}

export function downloadDataUrl(url: string, filename = `mhn-gpt-${Date.now()}.png`) {
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function downloadUrl(url: string, filename?: string) {
  try {
    if (url.startsWith("data:") || url.startsWith("blob:")) {
      return downloadDataUrl(url, filename);
    }
    const res = await fetch(url, { mode: "cors" });
    const blob = await res.blob();
    const obj = URL.createObjectURL(blob);
    downloadDataUrl(obj, filename);
    setTimeout(() => URL.revokeObjectURL(obj), 1000);
  } catch {
    // fallback: open in new tab
    window.open(url, "_blank", "noopener");
  }
}
