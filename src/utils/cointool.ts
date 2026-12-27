import { CointoolMintData } from '../types';

// Each map belongs to one chain, wallet and salt, across all RPC pages.
export function addVmu(
  batches: Map<number, CointoolMintData>,
  vmu: Omit<CointoolMintData, 'count' | 'maturityDate'>
) {
  const batch = batches.get(vmu.maturityTs);
  if (batch) {
    batch.count++;
    return;
  }
  batches.set(vmu.maturityTs, {
    ...vmu, count: 1,
    maturityDate: new Date(vmu.maturityTs * 1000).toISOString().split('T')[0]
  });
}
