import { claimErrorMessage } from './claim';

type Hash = `0x${string}`;
type Status = 'requesting' | 'pending' | 'unknown' | 'confirmed' | 'reverted' | 'cancelled' | 'replaced' | 'failed';
type Receipt = { status: 'success' | 'reverted'; transactionHash: Hash };
type Replacement = { reason: 'repriced' | 'cancelled' | 'replaced'; transactionReceipt: Receipt };
export type WaitForReceipt = (hash: Hash, onReplaced: (replacement: Replacement) => void) => Promise<Receipt>;

export interface Claim {
  id: string;
  owner: string;
  chainId: number;
  chainName: string;
  status: Status;
  hash?: Hash;
  error?: string;
}

export const locked = (claim?: Claim) =>
  claim && ['requesting', 'pending', 'unknown', 'confirmed'].includes(claim.status);

// The registry outlives the account-keyed app and every table render.
let claims: readonly Claim[] = [];
const listeners = new Set<() => void>();
export const snapshot = () => claims;
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function publish(claim: Claim) {
  claims = [claim, ...claims.filter(item => item.id !== claim.id)];
  listeners.forEach(listener => listener());
}

export async function submitClaim(
  mint: Pick<Claim, 'id' | 'owner' | 'chainId' | 'chainName'>,
  send: () => Promise<Hash>,
  wait: WaitForReceipt
) {
  if (locked(claims.find(item => item.id === mint.id))) return;
  publish({ ...mint, status: 'requesting' });
  let hash: Hash;
  try {
    hash = await send();
  } catch (error) {
    publish({ ...mint, status: 'failed', error: claimErrorMessage(error, mint.chainName) });
    return;
  }
  return confirm({ ...mint, hash, status: 'pending' }, wait);
}

export function recheckClaim(id: string, wait: WaitForReceipt) {
  const claim = claims.find(item => item.id === id);
  if (claim?.status === 'unknown' && claim.hash) {
    return confirm({ ...claim, hash: claim.hash, status: 'pending' }, wait);
  }
}

async function confirm(claim: Claim & { hash: Hash }, wait: WaitForReceipt) {
  publish(claim);
  let replacement: Replacement | undefined;
  let receipt: Receipt | undefined;
  try {
    receipt = await wait(claim.hash, next => { replacement = next; });
  } catch {
    // A transport error alone is never evidence the transaction failed.
  }
  if (replacement) receipt = replacement.transactionReceipt;
  // A different hash without replacement metadata cannot prove this claim succeeded.
  else if (receipt?.transactionHash !== claim.hash) receipt = undefined;
  const status = replacement && replacement.reason !== 'repriced' ? replacement.reason
    : receipt?.status === 'success' ? 'confirmed'
    : receipt?.status === 'reverted' ? 'reverted' : 'unknown';
  publish({ ...claim, status, hash: receipt?.transactionHash ?? claim.hash });
  return status === 'confirmed';
}
