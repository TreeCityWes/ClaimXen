import { SingleMintData } from '../types';

// userMints() has several outputs, so viem returns them as a list in this order:
// user, term, maturityTs, rank, amplifier, eaaRate.
export function parseUserMint(result: readonly unknown[], address: string, chain: string): SingleMintData | null {
  const [user, term, maturityTs, rank, amplifier, eaaRate] = result;
  if (BigInt(user as string) === BigInt(0)) return null;

  return {
    address,
    chain,
    term: Number(term),
    maturityTs: Number(maturityTs),
    rank: Number(rank),
    amplifier: Number(amplifier),
    eaaRate: Number(eaaRate)
  };
}
