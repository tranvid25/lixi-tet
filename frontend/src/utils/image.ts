const MAX_DATA_URL_BYTES = 950_000; // safely below 1 MB contract limit

/**
 * Resize and compress a QR image File to a PNG/JPEG/WEBP data URL under 1 MB.
 * Keeps QR sharpness high by preferring crisp scaling and trying PNG first for small graphics.
 */
export async function compressQrImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn tệp hình ảnh (PNG, JPG hoặc WebP).');
  }

  const bitmap = await loadImage(file);
  const maxDim = 900;
  let width = bitmap.width;
  let height = bitmap.height;

  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
  }

  // Fill white behind transparent PNG QR codes so they always scan cleanly
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);

  // Try crisp PNG first (best for black-and-white QR codes)
  const pngUrl = canvas.toDataURL('image/png');
  if (pngUrl.length <= MAX_DATA_URL_BYTES) {
    return pngUrl;
  }

  // Fall back to progressively smaller/compressed WebP or JPEG
  for (const quality of [0.9, 0.8, 0.68, 0.55]) {
    const webp = canvas.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp') && webp.length <= MAX_DATA_URL_BYTES) {
      return webp;
    }
    const jpeg = canvas.toDataURL('image/jpeg', quality);
    if (jpeg.length <= MAX_DATA_URL_BYTES) {
      return jpeg;
    }
  }

  // Final downscale pass
  const smallCanvas = document.createElement('canvas');
  const scale = 0.6;
  smallCanvas.width = Math.max(240, Math.round(width * scale));
  smallCanvas.height = Math.max(240, Math.round(height * scale));
  const sctx = smallCanvas.getContext('2d');
  if (!sctx) throw new Error('Không thể nén ảnh QR.');
  sctx.fillStyle = '#FFFFFF';
  sctx.fillRect(0, 0, smallCanvas.width, smallCanvas.height);
  sctx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);

  const finalJpeg = smallCanvas.toDataURL('image/jpeg', 0.72);
  if (finalJpeg.length > MAX_DATA_URL_BYTES) {
    throw new Error('Ảnh quá lớn, vui lòng chụp màn hình mã QR nhỏ hơn.');
  }
  return finalJpeg;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Không đọc được tệp ảnh này.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Lỗi đọc tệp ảnh.'));
    reader.readAsDataURL(file);
  });
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to textarea fallback
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
