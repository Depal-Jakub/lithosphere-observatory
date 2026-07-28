import * as THREE from 'three';

export function createEarthSurfaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new THREE.CanvasTexture(canvas);
  }

  const image = ctx.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y += 1) {
    const lat = 90 - (y / canvas.height) * 180;
    for (let x = 0; x < canvas.width; x += 1) {
      const lon = (x / canvas.width) * 360 - 180;
      const ridge = Math.sin((lon + 24) * 0.11) * Math.cos(lat * 0.07);
      const land =
        Math.sin(lon * 0.047 + Math.sin(lat * 0.12) * 1.7) +
        Math.cos(lat * 0.091) +
        Math.sin((lon + lat) * 0.039) * 0.72;
      const continent = land > 0.25 || (lon > -83 && lon < -30 && lat > -58 && lat < 16) || (lon > -132 && lon < -62 && lat > 18 && lat < 70);
      const trench = Math.abs(Math.sin((lon + 78) * 0.12) + Math.cos((lat + 17) * 0.16)) < 0.08;
      const shade = Math.max(0, Math.min(1, (Math.cos((lon + 38) * 0.018) + 1) / 2));
      const i = (y * canvas.width + x) * 4;
      if (continent) {
        image.data[i] = 27 + shade * 24 + ridge * 9;
        image.data[i + 1] = 45 + shade * 28;
        image.data[i + 2] = 36 + shade * 22;
      } else {
        image.data[i] = 9 + shade * 16;
        image.data[i + 1] = 20 + shade * 28;
        image.data[i + 2] = 32 + shade * 36;
      }
      if (trench) {
        image.data[i] += 28;
        image.data[i + 1] += 12;
        image.data[i + 2] += 8;
      }
      const noise = (Math.sin(x * 13.13 + y * 1.91) + Math.sin(x * 0.77 + y * 9.31)) * 3.2;
      image.data[i] = clampByte(image.data[i] + noise);
      image.data[i + 1] = clampByte(image.data[i + 1] + noise);
      image.data[i + 2] = clampByte(image.data[i + 2] + noise);
      image.data[i + 3] = 255;
    }
  }

  ctx.putImageData(image, 0, 0);
  ctx.strokeStyle = 'rgba(85,230,224,.22)';
  ctx.lineWidth = 1;
  for (let lon = -160; lon <= 160; lon += 20) {
    ctx.beginPath();
    const x = ((lon + 180) / 360) * canvas.width;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,.12)';
  for (let lat = -60; lat <= 60; lat += 20) {
    ctx.beginPath();
    const y = ((90 - lat) / 180) * canvas.height;
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, value));
}
