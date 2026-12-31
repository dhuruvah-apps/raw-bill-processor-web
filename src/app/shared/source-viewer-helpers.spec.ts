import { classify, isOwnBlob } from './source-viewer-helpers';

const blobOf = (content: string, type: string): Blob => new Blob([content], { type });

describe('classify', () => {
  it('shows a real PDF in a frame', async () => {
    const shown = await classify(blobOf('%PDF-1.4\n…', 'application/pdf'));

    expect(shown.kind).toBe('pdf');
    expect(shown.blob.type).toBe('application/pdf');
  });

  it('does not take a PDF label on something that is not a PDF', async () => {
    const shown = await classify(blobOf('<html><script>fetch("/api/v1/auth/refresh")</script>', 'application/pdf'));

    expect(shown.kind).toBe('other');
    expect(shown.blob.type).toBe('application/octet-stream');
  });

  it.each(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp'])('draws %s as a picture', async (type) => {
    const shown = await classify(blobOf('data', type));

    expect(shown.kind).toBe('image');
    expect(shown.blob.type).toBe(type);
  });

  it.each(['text/html', 'application/xhtml+xml', 'text/xml', 'image/svg+xml', 'image/tiff', 'text/csv', 'application/vnd.ms-excel', ''])(
    'offers %j only as a download, as an opaque type',
    async (type) => {
      const shown = await classify(blobOf('<svg onload="alert(1)"/>', type));

      expect(shown.kind).toBe('other');
      expect(shown.blob.type).toBe('application/octet-stream');
    },
  );

  it('keeps the content of the file', async () => {
    const shown = await classify(blobOf('a,b\n1,2', 'text/csv'));

    expect(await shown.blob.text()).toBe('a,b\n1,2');
  });
});

describe('isOwnBlob', () => {
  it('accepts only a blob address made by this page', () => {
    expect(isOwnBlob(`blob:${window.location.origin}/3f2c`)).toBe(true);
    expect(isOwnBlob('blob:https://evil.example/3f2c')).toBe(false);
    expect(isOwnBlob('https://evil.example/file.pdf')).toBe(false);
    expect(isOwnBlob('javascript:alert(1)')).toBe(false);
  });
});
