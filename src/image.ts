/** Recorta o quadrado do centro (a mesma área que a tela mostra), reduz e vira JPEG. */
export function toJpeg(source: HTMLVideoElement | ImageBitmap, max = 1440): Promise<Blob> {
  const width = source instanceof HTMLVideoElement ? source.videoWidth : source.width;
  const height = source instanceof HTMLVideoElement ? source.videoHeight : source.height;
  const side = Math.min(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.min(side, max);
  canvas
    .getContext('2d')!
    .drawImage(source, (width - side) / 2, (height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Não deu para gerar a foto.'))), 'image/jpeg', 0.85),
  );
}
