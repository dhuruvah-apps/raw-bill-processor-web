import type { FailedFileOut, HeldBillOut, MoveTarget } from '../api/types';

/** A failed file is told apart by its client and name. */
export function fileKey(file: FailedFileOut): string {
  return `${file.client_code}/${file.source_file}`;
}

/** Which GSTIN on a held bill belongs to the client it could be moved to: the buyer's, the seller's, or neither. */
export function matchKind(held: HeldBillOut, target: MoveTarget): 'buyer' | 'seller' | 'none' {
  if (target.gstin !== '' && held.buyer_gstin === target.gstin) {
    return 'buyer';
  }
  if (target.gstin !== '' && held.seller_gstin === target.gstin) {
    return 'seller';
  }
  return 'none';
}
