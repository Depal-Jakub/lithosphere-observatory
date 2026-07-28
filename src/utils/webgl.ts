export function detectWebGL(): { supported: boolean; renderer: string } {
  try {
    const canvas = document.createElement('canvas');
    const webgl2 = canvas.getContext('webgl2');
    if (webgl2) return { supported: true, renderer: 'WebGL2' };
    const webgl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (webgl) return { supported: true, renderer: 'WebGL' };
    return { supported: false, renderer: 'Static fallback' };
  } catch {
    return { supported: false, renderer: 'Static fallback' };
  }
}
