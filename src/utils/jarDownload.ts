export interface JarDownloadResult {
  ok: boolean;
  filename: string;
  sizeBytes?: number;
  reason?: 'cookie_check' | 'http_error' | 'network_error';
}

export function isJarZipHeader(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

export function extractFileNameFromUrl(
  url: string,
  fallback = 'UndeadNights-2.1.4-Fabric-mc1.21.11-patched.jar'
): string {
  const withoutHashOrQuery = url.split('#')[0].split('?')[0];
  const segments = withoutHashOrQuery.split('/').filter(Boolean);
  const last = segments[segments.length - 1];
  return last && last.length > 0 ? last : fallback;
}

export async function downloadJarWithVerification(
  url: string
): Promise<JarDownloadResult> {
  const filename = extractFileNameFromUrl(url);
  try {
    const response = await fetch(url, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!response.ok) {
      return { ok: false, filename, reason: 'http_error' };
    }

    const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
    if (contentType.includes('text/html')) {
      return { ok: false, filename, reason: 'cookie_check' };
    }

    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (!isJarZipHeader(bytes)) {
      return { ok: false, filename, reason: 'cookie_check' };
    }

    const blob = new Blob([buffer], { type: 'application/java-archive' });
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);

    return { ok: true, filename, sizeBytes: bytes.byteLength };
  } catch {
    return { ok: false, filename, reason: 'network_error' };
  }
}
