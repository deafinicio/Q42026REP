self.onmessage = async (e: MessageEvent<File>) => {
  try {
    const bitmap = await createImageBitmap(e.data),
      scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    const canvas = new OffscreenCanvas(
      Math.max(1, Math.round(bitmap.width * scale)),
      Math.max(1, Math.round(bitmap.height * scale)),
    );
    canvas
      .getContext("2d")!
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    self.postMessage(
      await canvas.convertToBlob({ type: "image/webp", quality: 0.89 }),
    );
  } catch {
    self.postMessage(null);
  }
};
export {};
