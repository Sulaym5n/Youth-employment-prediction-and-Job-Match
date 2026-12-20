import { BadRequestException, Injectable, NotFoundException, PayloadTooLargeException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentType, StoredFile } from '@prisma/client';
import { createHash, randomUUID } from 'crypto';
import { createReadStream, existsSync } from 'fs';
import { mkdir, writeFile } from 'fs/promises';
import { join, resolve } from 'path';
import { PrismaService } from '../../database/prisma.service';
import { AppConfig } from '../../config/configuration';
import { DetectedType, detectFileType, DOCUMENT_TYPES, EXT_BY_TYPE, IMAGE_TYPES, MIME_BY_TYPE } from './file-signatures';

export interface UploadedBinary {
  originalname: string;
  size: number;
  buffer: Buffer;
}

const LOGO_MAX_BYTES = 2 * 1024 * 1024;

/**
 * Stores uploads on a private volume (never under a static web root).
 * Callers are responsible for authorising access before calling `open`.
 */
@Injectable()
export class StorageService {
  private readonly root: string;
  private readonly maxBytes: number;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<AppConfig, true>,
  ) {
    const storage = config.get('storage', { infer: true });
    this.root = resolve(storage.dir);
    this.maxBytes = storage.maxUploadBytes;
  }

  async save(ownerId: string, type: DocumentType, file: UploadedBinary | undefined): Promise<StoredFile> {
    if (!file || !file.buffer?.length) throw new BadRequestException('A file is required');
    const isImage = type === DocumentType.COMPANY_LOGO;
    const limit = isImage ? LOGO_MAX_BYTES : this.maxBytes;
    if (file.size > limit) {
      throw new PayloadTooLargeException(`File exceeds the ${Math.round(limit / 1024 / 1024)} MB limit`);
    }
    const detected = detectFileType(file.buffer);
    const allowed: DetectedType[] = isImage ? IMAGE_TYPES : DOCUMENT_TYPES;
    if (!detected || !allowed.includes(detected)) {
      throw new BadRequestException(
        isImage ? 'Logo must be a PNG, JPEG or WebP image' : 'Document must be a PDF, DOCX or DOC file',
      );
    }

    const now = new Date();
    const relDir = join(String(now.getUTCFullYear()), String(now.getUTCMonth() + 1).padStart(2, '0'));
    const storageKey = join(relDir, randomUUID());
    await mkdir(join(this.root, relDir), { recursive: true });
    await writeFile(join(this.root, storageKey), file.buffer, { mode: 0o600 });

    return this.prisma.storedFile.create({
      data: {
        ownerId,
        type,
        originalName: sanitizeFileName(file.originalname, EXT_BY_TYPE[detected]),
        storageKey,
        mimeType: MIME_BY_TYPE[detected],
        sizeBytes: file.size,
        checksum: createHash('sha256').update(file.buffer).digest('hex'),
      },
    });
  }

  open(file: Pick<StoredFile, 'storageKey'>) {
    const path = resolve(this.root, file.storageKey);
    if (!path.startsWith(this.root) || !existsSync(path)) {
      throw new NotFoundException('File not found');
    }
    return createReadStream(path);
  }
}

export function sanitizeFileName(name: string, ext: string): string {
  const base = (name || 'document')
    .replace(/\.[^.]*$/, '')
    .replace(/[^\w\- ]+/g, '')
    .trim()
    .slice(0, 80);
  return `${base || 'document'}${ext}`;
}
