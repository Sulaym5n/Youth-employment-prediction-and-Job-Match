import { detectFileType } from './file-signatures';

const b = (...bytes: number[]) => Buffer.from(bytes);

describe('detectFileType', () => {
  it('detects real documents and images by magic bytes', () => {
    expect(detectFileType(Buffer.from('%PDF-1.7\n...'))).toBe('pdf');
    expect(detectFileType(b(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe('png');
    expect(detectFileType(b(0xff, 0xd8, 0xff, 0xe0))).toBe('jpeg');
    expect(detectFileType(Buffer.concat([Buffer.from('RIFF'), b(0, 0, 0, 0), Buffer.from('WEBPVP8 ')]))).toBe('webp');
    expect(detectFileType(b(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1))).toBe('doc');
    expect(detectFileType(Buffer.concat([b(0x50, 0x4b, 0x03, 0x04), Buffer.from('....word/document.xml')]))).toBe('docx');
  });

  it('rejects disguised or unknown content', () => {
    expect(detectFileType(Buffer.from('<script>alert(1)</script>'))).toBeNull();
    expect(detectFileType(Buffer.from('MZ\x90\x00'))).toBeNull(); // Windows executable
    expect(detectFileType(Buffer.concat([b(0x50, 0x4b, 0x03, 0x04), Buffer.from('payload.exe')]))).toBeNull(); // plain zip
    expect(detectFileType(Buffer.alloc(0))).toBeNull();
  });
});
