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

export async function loadFirstSource<T extends { path: string }>(
  sources: readonly T[],
): Promise<{ image: HTMLImageElement; source: T } | null> {
  for (const source of sources) {
    const image = await loadImage(source.path);
    if (image) return { image, source };
  }
  return null;
}

export function silhouette(
  image: HTMLImageElement,
  color: string,
): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth || image.width;
  canvas.height = image.naturalHeight || image.height;
  const context = canvas.getContext('2d');
  if (!context || !canvas.width || !canvas.height) return null;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = color;
  context.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

export function loadLogo(src: string): Promise<HTMLImageElement | null> {
  const retry = `${src}${src.includes('?') ? '&' : '?'}pdz-export=1`;
  return loadFirstImage([src, retry]);
}

export async function loadIcon(
  path: string,
  color: string,
): Promise<HTMLImageElement | null> {
  try {
    const response = await fetch(path);
    if (!response.ok) return null;
    const doc = new DOMParser().parseFromString(
      await response.text(),
      'image/svg+xml',
    );
    const svg = doc.querySelector('svg');
    if (!svg) return null;
    const [, , boxWidth, boxHeight] = (svg.getAttribute('viewBox') ?? '')
      .split(/[\s,]+/)
      .map(Number);
    if (boxWidth && boxHeight) {
      svg.setAttribute('width', `${boxWidth}`);
      svg.setAttribute('height', `${boxHeight}`);
    }
    svg.setAttribute('color', color);
    svg.style.color = color;
    const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(svg)], {
        type: 'image/svg+xml',
      }),
    );
    const image = await loadImage(url);
    URL.revokeObjectURL(url);
    return image;
  } catch {
    return null;
  }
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
