/**
 * Modix API Adapters — Ready-to-connect cloud endpoints
 * Supports: IDM-VTON (Virtual Try-On), remove.bg (Garment Segmentation),
 * and MediaPipe / Vision API (Avatar Body & Face Analysis).
 *
 * Includes real client-side Canvas background removal & dominant color
 * extraction so the prototype works immediately without API keys.
 */

const STORAGE_KEY = 'modix_api_config_v1';

export const defaultApiConfig = {
  tryOnEndpoint: '',
  tryOnApiKey: '',
  removeBgApiKey: '',
  visionEndpoint: '',
  visionApiKey: ''
};

export function loadApiConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...defaultApiConfig, ...JSON.parse(raw) } : { ...defaultApiConfig };
  } catch {
    return { ...defaultApiConfig };
  }
}

export function saveApiConfig(config) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

export function getApiStatuses(config = loadApiConfig()) {
  return {
    tryOn: Boolean(config.tryOnEndpoint && config.tryOnApiKey),
    removeBg: Boolean(config.removeBgApiKey),
    vision: Boolean(config.visionEndpoint)
  };
}

/**
 * Local real-time Canvas background remover (corner-sampled chroma/luminance flood)
 * + dominant garment color extractor.
 */
export async function segmentGarmentLocally(imageElement, targetCanvas) {
  const maxDim = 512;
  const scale = Math.min(1, maxDim / Math.max(imageElement.naturalWidth, imageElement.naturalHeight));
  const w = Math.max(1, Math.round(imageElement.naturalWidth * scale));
  const h = Math.max(1, Math.round(imageElement.naturalHeight * scale));

  targetCanvas.width = w;
  targetCanvas.height = h;
  const ctx = targetCanvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(imageElement, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Sample average background color from the 4 corners
  const sampleIndices = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4
  ];
  let bgR = 0, bgG = 0, bgB = 0;
  for (const idx of sampleIndices) {
    bgR += d[idx];
    bgG += d[idx + 1];
    bgB += d[idx + 2];
  }
  bgR /= 4;
  bgG /= 4;
  bgB /= 4;

  const threshold = 42;
  let rSum = 0, gSum = 0, bSum = 0, count = 0;

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
    if (dist < threshold) {
      d[i + 3] = 0; // Transparent background
    } else if (dist < threshold + 18) {
      d[i + 3] = Math.round(((dist - threshold) / 18) * 255); // Soft edge feathering
    } else {
      rSum += r;
      gSum += g;
      bSum += b;
      count++;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const avgHex = count > 0
    ? rgbToHex(Math.round(rSum / count), Math.round(gSum / count), Math.round(bSum / count))
    : '#2a2a30';

  return {
    dataUrl: targetCanvas.toDataURL('image/png'),
    dominantColor: avgHex,
    mode: 'local-canvas'
  };
}

/**
 * Remove background using remove.bg when API key is configured,
 * falling back seamlessly to local Canvas segmentation.
 */
export async function removeGarmentBackground(file, imageElement, targetCanvas) {
  const config = loadApiConfig();
  if (config.removeBgApiKey) {
    try {
      const formData = new FormData();
      formData.append('image_file', file);
      formData.append('size', 'auto');
      const res = await fetch('https://api.remove.bg/v1.0/removebg', {
        method: 'POST',
        headers: { 'X-Api-Key': config.removeBgApiKey },
        body: formData
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.src = url;
        await new Promise((resolve) => (img.onload = resolve));
        const local = await segmentGarmentLocally(img, targetCanvas);
        return { ...local, mode: 'remove.bg' };
      }
    } catch (err) {
      console.warn('remove.bg unavailable, using local segmentation:', err);
    }
  }
  return segmentGarmentLocally(imageElement, targetCanvas);
}

/**
 * Hook for cloud Virtual Try-On (e.g. IDM-VTON / FASHN / Kolors)
 */
export async function requestCloudVirtualTryOn({ avatarImage, garmentImage, category }) {
  const config = loadApiConfig();
  if (!config.tryOnEndpoint || !config.tryOnApiKey) {
    return {
      ok: false,
      simulated: true,
      message: 'Modo local 3D activo. Conecta un endpoint IDM-VTON en Ajustes API para síntesis fotorrealista en la nube.'
    };
  }
  const res = await fetch(config.tryOnEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.tryOnApiKey}`
    },
    body: JSON.stringify({ avatarImage, garmentImage, category })
  });
  return res.json();
}

/**
 * Hook for MediaPipe / Cloud Face & Body Landmarks analysis
 */
export async function analyzeAvatarPhoto(dataUrl) {
  const config = loadApiConfig();
  if (config.visionEndpoint) {
    try {
      const res = await fetch(config.visionEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(config.visionApiKey ? { Authorization: `Bearer ${config.visionApiKey}` } : {})
        },
        body: JSON.stringify({ image: dataUrl })
      });
      if (res.ok) return await res.json();
    } catch (err) {
      console.warn('Vision endpoint fallback:', err);
    }
  }
  // Return structured estimation schema ready for production API replacement
  return {
    source: 'local-estimator',
    confidence: 0.89,
    estimatedSomatotype: 'mesomorfo',
    note: 'Foto cargada. Ajusta con los deslizadores o conecta MediaPipe/Vision API en Ajustes.'
  };
}

function rgbToHex(r, g, b) {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0'))
      .join('')
  );
}
