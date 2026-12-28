// Saves the image on a canvas as a PNG file: through the share sheet on phones and tablets, where
// it can go to the photos, and as a download elsewhere or if the sheet cannot be opened.
export async function saveImage(canvas: HTMLCanvasElement, name: string) {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) {
    console.warn('The image could not be encoded');
    return;
  }
  const files = [new File([blob], name, { type: 'image/png' })];
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files });
      return;
    } catch (e) {
      // Closed without choosing anything: that is an answer
      if (e instanceof DOMException && e.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // The download reads the URL after the click
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
