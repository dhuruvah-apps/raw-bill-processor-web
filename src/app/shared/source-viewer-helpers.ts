/** How a fetched file is shown: in a frame, as a picture, or only offered as a download. */
export type SourceKind = 'image' | 'pdf' | 'other';

/** The picture types every browser draws in an <img>. SVG is left out on purpose, and TIFF cannot be drawn by browsers. */
const IMAGE_TYPES: readonly string[] = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp'];

const PDF_MAGIC = '%PDF-';

/**
 * Decide what a fetched file is, by what is in it and an allow-list, not by the type the server put on it (the server takes
 * that from the file name the sender chose). The returned blob has a type chosen here: a `blob:` address has the origin of this
 * app, so a blob of any active type (HTML, SVG, XML) must never be shown or linked as one.
 */
export async function classify(blob: Blob): Promise<{ kind: SourceKind; blob: Blob }> {
  if (blob.type === 'application/pdf' && (await blob.slice(0, PDF_MAGIC.length).text()) === PDF_MAGIC) {
    return { kind: 'pdf', blob: new Blob([blob], { type: 'application/pdf' }) };
  }
  if (IMAGE_TYPES.includes(blob.type)) {
    return { kind: 'image', blob: new Blob([blob], { type: blob.type }) };
  }
  return { kind: 'other', blob: new Blob([blob], { type: 'application/octet-stream' }) };
}

/** Whether an address is a `blob:` made by this page, the only kind that may be handed to the frame. */
export function isOwnBlob(address: string): boolean {
  return address.startsWith(`blob:${window.location.origin}/`);
}
