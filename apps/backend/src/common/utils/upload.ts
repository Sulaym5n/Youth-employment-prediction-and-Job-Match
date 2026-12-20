import { memoryStorage } from 'multer';

/**
 * Multer options shared by all upload endpoints. Files are kept in memory
 * (bounded by the size limit) so their bytes can be sniffed before anything
 * touches the disk.
 */
export function uploadOptions(maxBytes = parseInt(process.env.MAX_UPLOAD_MB ?? '5', 10) * 1024 * 1024) {
  return {
    storage: memoryStorage(),
    limits: { fileSize: maxBytes, files: 1, fields: 20 },
  };
}

export function contentDisposition(fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}
