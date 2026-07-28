export type ExportScope = 'scene' | 'dashboard';
export type ExportBackground = 'black' | 'transparent';

export interface ExportOptions {
  scope: ExportScope;
  scale: 1 | 2;
  background: ExportBackground;
  includeLegend: boolean;
  metadata: string[];
}

export async function exportCurrentView(
  options: ExportOptions = {
    scope: 'scene',
    scale: 1,
    background: 'black',
    includeLegend: true,
    metadata: ['Synthetic explanatory model'],
  },
): Promise<boolean> {
  await nextPaint();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  if (options.scope === 'dashboard') {
    await exportDashboard(options, stamp);
  } else {
    await exportScene(options, stamp);
  }
  return true;
}

async function exportScene(
  options: ExportOptions,
  stamp: string,
): Promise<void> {
  const source = document.querySelector<HTMLCanvasElement>(
    'canvas.earth-canvas, .earth-canvas canvas',
  );
  if (!source) throw new Error('WebGL scene canvas is not available.');

  const multiplier = Math.min(
    options.scale,
    8192 / Math.max(1, source.width),
    8192 / Math.max(1, source.height),
  );
  const output = document.createElement('canvas');
  output.width = Math.max(1, Math.round(source.width * multiplier));
  output.height = Math.max(1, Math.round(source.height * multiplier));
  const context = output.getContext('2d');
  if (!context) throw new Error('2D export context is not available.');

  if (options.background === 'black') {
    context.fillStyle = '#020609';
    context.fillRect(0, 0, output.width, output.height);
  }
  context.drawImage(source, 0, 0, output.width, output.height);
  if (options.includeLegend) {
    drawSceneLegend(context, output, options.metadata);
  }

  const blob = await canvasToBlob(output);
  downloadBlob(blob, `lithosphere-scene-${stamp}.png`);
}

async function exportDashboard(
  options: ExportOptions,
  stamp: string,
): Promise<void> {
  const root = document.querySelector<HTMLElement>('.app-shell');
  if (!root) throw new Error('Dashboard root is not available.');
  const legend = options.includeLegend
    ? createDashboardLegend(options.metadata)
    : null;
  if (legend) root.append(legend);

  try {
    const { toBlob } = await import('html-to-image');
    const blob = await toBlob(root, {
      backgroundColor:
        options.background === 'transparent' ? undefined : '#020609',
      cacheBust: false,
      pixelRatio: options.scale,
      width: root.offsetWidth,
      height: root.offsetHeight,
      filter: (node) =>
        !(
          node instanceof HTMLElement &&
          node.dataset.exportUi === 'true'
        ),
    });
    if (!blob) throw new Error('Dashboard renderer returned an empty image.');
    downloadBlob(blob, `lithosphere-dashboard-${stamp}.png`);
  } finally {
    legend?.remove();
  }
}

function drawSceneLegend(
  context: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  metadata: string[],
) {
  const ratio = Math.max(1, canvas.width / 1800);
  const padding = 22 * ratio;
  const lineHeight = 19 * ratio;
  const lines = [
    'LITHOSPHERE / DEEP EARTH OBSERVATORY',
    ...metadata.slice(0, 3),
  ];
  const bandHeight = padding * 2 + lineHeight * lines.length;
  context.fillStyle = 'rgba(2, 6, 9, 0.82)';
  context.fillRect(
    0,
    canvas.height - bandHeight,
    canvas.width,
    bandHeight,
  );
  context.strokeStyle = 'rgba(85, 230, 224, 0.58)';
  context.lineWidth = Math.max(1, ratio);
  context.beginPath();
  context.moveTo(0, canvas.height - bandHeight);
  context.lineTo(canvas.width, canvas.height - bandHeight);
  context.stroke();
  context.font = `${13 * ratio}px "IBM Plex Mono", monospace`;
  context.textBaseline = 'top';
  lines.forEach((line, index) => {
    context.fillStyle = index === 0 ? '#e7e2d8' : '#9eaaa9';
    context.fillText(
      line,
      padding,
      canvas.height - bandHeight + padding + index * lineHeight,
    );
  });
}

function createDashboardLegend(metadata: string[]): HTMLDivElement {
  const legend = document.createElement('div');
  legend.className = 'export-capture-legend';
  legend.innerHTML = [
    '<strong>LITHOSPHERE / DEEP EARTH OBSERVATORY</strong>',
    ...metadata
      .slice(0, 3)
      .map((line) => `<span>${escapeHtml(line)}</span>`),
  ].join('');
  return legend;
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;',
      })[character] ?? character,
  );
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('PNG encoder returned an empty image.'));
    }, 'image/png');
  });
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

export async function toggleFullscreen(): Promise<boolean> {
  if (!document.fullscreenElement) {
    await document.documentElement.requestFullscreen?.();
    return true;
  }
  await document.exitFullscreen?.();
  return false;
}
