import * as THREE from 'three';

/**
 * Generates a lightweight 256x256 handmade cotton paper texture for subtle
 * tactile warmth on the folded paper plane (zero external image downloads).
 */
export function createPaperTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Warm ivory base
  ctx.fillStyle = '#fdf8ef';
  ctx.fillRect(0, 0, size, size);

  // Subtle fiber speckles
  let seed = 1337;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 2 + rand() * 8;
    const ang = rand() * Math.PI * 2;
    const warm = rand() > 0.5;
    ctx.strokeStyle = warm ? 'rgba(218, 200, 174, 0.14)' : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 0.6 + rand() * 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Delicate subtle crease shadow along the center axis (U = 0.5)
  const crease = ctx.createLinearGradient(size * 0.45, 0, size * 0.55, 0);
  crease.addColorStop(0, 'rgba(180, 155, 130, 0)');
  crease.addColorStop(0.5, 'rgba(180, 155, 130, 0.12)');
  crease.addColorStop(1, 'rgba(180, 155, 130, 0)');
  ctx.fillStyle = crease;
  ctx.fillRect(size * 0.45, 0, size * 0.1, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}
