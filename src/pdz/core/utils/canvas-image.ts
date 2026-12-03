export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

export async function loadFirstImage(
  sources: readonly string[],
): Promise<HTMLImageElement | null> {
  for (const src of sources) {
    const image = await loadImage(src);
    if (image) return image;
  }
  return null;
}

function rootStyle(): CSSStyleDeclaration {
  return getComputedStyle(document.body);
}

export function themeColor(name: string, fallback: string): string {
  return rootStyle().getPropertyValue(`--pdz-color-${name}`).trim() || fallback;
}

export function themeFont(name: 'display' | 'body', fallback = 'sans-serif') {
  return rootStyle().getPropertyValue(`--pdz-font-${name}`).trim() || fallback;
}

export async function loadFonts(fonts: readonly string[]): Promise<void> {
  if (!document.fonts?.load) return;
  await Promise.all(
    fonts.map((font) => document.fonts.load(font).catch(() => [])),
  );
}

export function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } catch {
      resolve(null);
    }
  });
}

export function fileName(name: string, extension: string, fallback = 'export') {
  const base =
    name.trim().replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-') || fallback;
  return `${base}.${extension}`;
}

export function downloadBlob(content: Blob, name: string): void {
  const url = URL.createObjectURL(content);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function canCopyImage(): boolean {
  return (
    typeof ClipboardItem !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    !!navigator.clipboard?.write
  );
}

export function copyImage(image: Promise<Blob>): Promise<void> {
  return navigator.clipboard.write([new ClipboardItem({ 'image/png': image })]);
}

export function fitText(
  context: CanvasRenderingContext2D,
  text: string,
  width: number,
): string {
  if (context.measureText(text).width <= width) return text;
  let end = text.length;
  while (end > 0 && context.measureText(`${text.slice(0, end)}…`).width > width)
    end--;
  return `${text.slice(0, end).trimEnd()}…`;
}
