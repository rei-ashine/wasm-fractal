// The image on a canvas as a PNG, encoded at once. Not with toBlob: in Chromium its result came
// over 6 seconds late now and then.
function encodePng(canvas: HTMLCanvasElement): Uint8Array<ArrayBuffer> | null {
  const [head, base64] = canvas.toDataURL('image/png').split(',');
  if (head !== 'data:image/png;base64') return null;
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

// Saves the image on a canvas as a PNG file: through the share sheet on phones and tablets, where
// it can go to the photos, and as a download elsewhere or if the sheet cannot be opened. Nothing
// is awaited before the sheet, which browsers open only right after a tap.
export async function saveImage(canvas: HTMLCanvasElement, name: string) {
  const png = encodePng(canvas);
  if (!png) {
    console.warn('The image could not be encoded');
    return;
  }
  const file = new File([png], name, { type: 'image/png' });
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      // Closed without choosing anything: that is an answer
      if (e instanceof DOMException && e.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // The download reads the URL after the click
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
