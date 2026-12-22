import { CanvasTexture, SRGBColorSpace } from 'three';

/** Short text for a sky-dome sprite. The caller disposes it. */
export function labelTexture(text: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = '32px "Noto Sans TC", "PingFang TC", sans-serif';
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(text).width) + 16;
  canvas.height = 48;
  ctx.font = font; // resizing a canvas resets its state
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd9b8';
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 6;
  ctx.fillText(text, 8, 24);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}
