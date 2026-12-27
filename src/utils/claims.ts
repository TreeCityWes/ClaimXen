import { unsentReason } from './claim';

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
  marker?: string;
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

type Mint = Pick<Claim, 'id' | 'owner' | 'chainId' | 'chainName'>;
// Direct mint IDs include chain, normalized owner, rank and maturity.
const keyFor = (mint: Mint) => `claimxen:v1:${mint.id}`;
const active = new Set<string>();

function clear(id: string) {
  claims = claims.filter(item => item.id !== id);
  listeners.forEach(listener => listener());
}

function restore(mint: Mint, saved: string | null, error?: string) {
  if (saved === null) {
    if (locked(claims.find(c => c.id === mint.id))) clear(mint.id);
    return;
  }
  // A reload may have interrupted the wallet request before a hash came back.
  const hash = /^0x[0-9a-f]{64}$/i.test(saved) ? saved as Hash : undefined;
  const previous = claims.find(item => item.id === mint.id);
  if (previous?.marker === saved && previous.hash) return;
  const marker = saved.startsWith('?') ? saved : undefined;
  const confirmed = saved === 'confirmed';
  publish({ ...mint, hash, marker, status: confirmed ? 'confirmed' : 'unknown', error: confirmed ? undefined : error });
}

const unavailable = 'Cannot safely track this claim. Check your wallet and enable site storage in a browser with Web Locks before continuing.';

export function watchClaim(mint: Mint) {
  const sync = (event?: StorageEvent) => {
    if (active.has(mint.id) || (event?.key && event.key !== keyFor(mint))) return;
    try {
      restore(mint, localStorage.getItem(keyFor(mint)));
    } catch {
      publish({ ...(claims.find(c => c.id === mint.id) ?? mint), status: 'unknown', error: unavailable });
    }
  };
  sync();
  window.addEventListener('storage', sync);
  return () => window.removeEventListener('storage', sync);
}

// Never queue a second wallet request behind a first one. The browser releases
// the lock on tab close, leaving the durable marker for explicit recovery.
async function exclusive(mint: Mint, run: (key: string, saved: string | null) => Promise<boolean | undefined>) {
  if (active.has(mint.id)) return;
  active.add(mint.id);
  const key = keyFor(mint);
  try {
    return await navigator.locks.request(key, { ifAvailable: true }, lock => {
      const saved = localStorage.getItem(key);
      if (!lock) {
        restore(mint, saved, 'Another tab is handling this claim. Check that tab before trying again.');
        return;
      }
      return run(key, saved);
    });
  } catch {
    publish({ ...(claims.find(c => c.id === mint.id) ?? mint), status: 'unknown', error: unavailable });
  } finally {
    active.delete(mint.id);
  }
}

export async function submitClaim(mint: Mint, send: () => Promise<Hash>, wait: WaitForReceipt) {
  if (locked(claims.find(item => item.id === mint.id))) return;
  publish({ ...mint, status: 'requesting' });
  return exclusive(mint, async (key, saved) => {
    if (saved !== null) {
      restore(mint, saved);
      return;
    }
    // Distinguish interrupted requests even if another tab later submits the same mint.
    const marker = '?' + Date.now() + '-' + Math.random();
    localStorage.setItem(key, marker);
    let hash: Hash;
    try {
      hash = await send();
    } catch (error) {
      const reason = unsentReason(error, mint.chainName);
      if (reason) {
        localStorage.removeItem(key);
        publish({ ...mint, status: 'failed', error: reason });
      } else {
        publish({ ...mint, marker, status: 'unknown' });
      }
      return;
    }
    try {
      localStorage.setItem(key, hash);
    } catch {
      // The pre-send marker still blocks duplicates. Keep the hash visible in this tab.
      publish({ ...mint, hash, marker, status: 'unknown', error: 'Could not save this hash. Copy it and check your wallet before reloading.' });
      return;
    }
    return confirm({ ...mint, hash, status: 'pending' }, wait);
  });
}

export function recheckClaim(id: string, wait: WaitForReceipt) {
  const claim = claims.find(item => item.id === id);
  if (claim?.status === 'unknown' && claim.hash) {
    const hash = claim.hash;
    return exclusive(claim, async (key, saved) => {
      if (saved !== hash && saved !== claim.marker) {
        restore(claim, saved);
        return;
      }
      return confirm({ ...claim, hash, status: 'pending', error: undefined }, wait);
    });
  }
}

export function recoverClaim(claim: Claim, verified: () => boolean) {
  if (claim.status !== 'unknown') return;
  return exclusive(claim, async (key, saved) => {
    if (saved !== (claim.marker ?? claim.hash ?? '?')) {
      restore(claim, saved);
      return;
    }
    if (!verified()) return;
    localStorage.removeItem(key);
    clear(claim.id);
    return true;
  });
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
  if (status === 'confirmed') localStorage.setItem(keyFor(claim), 'confirmed');
  else if (status !== 'unknown') localStorage.removeItem(keyFor(claim));
  publish({ ...claim, status, hash: receipt?.transactionHash ?? claim.hash });
  return status === 'confirmed';
}
