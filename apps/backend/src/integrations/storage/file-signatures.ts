/**
 * Detects the real type of an upload from its bytes. The client-supplied
 * MIME type and file extension are never trusted on their own.
 */
export type DetectedType = 'pdf' | 'docx' | 'doc' | 'png' | 'jpeg' | 'webp';

export const MIME_BY_TYPE: Record<DetectedType, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  doc: 'application/msword',
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
};

export const EXT_BY_TYPE: Record<DetectedType, string> = {
  pdf: '.pdf',
  docx: '.docx',
  doc: '.doc',
  png: '.png',
  jpeg: '.jpg',
  webp: '.webp',
};

const startsWith = (buf: Buffer, bytes: number[], offset = 0) =>
  buf.length >= offset + bytes.length && bytes.every((b, i) => buf[offset + i] === b);

export function detectFileType(buf: Buffer): DetectedType | null {
  if (startsWith(buf, [0x25, 0x50, 0x44, 0x46, 0x2d])) return 'pdf'; // %PDF-
  if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (startsWith(buf, [0xff, 0xd8, 0xff])) return 'jpeg';
  if (startsWith(buf, [0x52, 0x49, 0x46, 0x46]) && startsWith(buf, [0x57, 0x45, 0x42, 0x50], 8)) return 'webp';
  if (startsWith(buf, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return 'doc';
  // DOCX is a ZIP container whose entries live under word/
  if (startsWith(buf, [0x50, 0x4b, 0x03, 0x04]) && buf.includes('word/')) return 'docx';
  return null;
}

export const DOCUMENT_TYPES: DetectedType[] = ['pdf', 'docx', 'doc'];
export const IMAGE_TYPES: DetectedType[] = ['png', 'jpeg', 'webp'];
