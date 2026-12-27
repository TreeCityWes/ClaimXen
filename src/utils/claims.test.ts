import { locked, recheckClaim, recoverClaim, watchClaim, snapshot, submitClaim, subscribe } from './claims';

const mint = { id: 'one', owner: '0xabc', chainId: 1, chainName: 'Ethereum' };
const hash = `0x${'1'.repeat(64)}` as const;
const held = new Set<string>();
const request = async (key: string, options: LockOptions, callback: LockGrantedCallback) => {
  expect(options.ifAvailable).toBe(true);
  if (held.has(key)) return callback(null);
  held.add(key);
  try { return await callback({ name: key, mode: 'exclusive' }); }
  finally { held.delete(key); }
};
Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
const newTab = () => {
  let tab!: typeof import('./claims');
  jest.isolateModules(() => { tab = require('./claims'); });
  return tab;
};
const success = { status: 'success', transactionHash: hash } as const;
const current = (id: string) => snapshot().find(item => item.id === id);

test('locks synchronously and survives losing every subscriber before the receipt', async () => {
  let calls = 0;
  const send = async (): Promise<typeof hash> => { calls++; return hash; };
  let finish!: (receipt: typeof success) => void;
  const pending = new Promise<typeof success>(resolve => { finish = resolve; });
  const unsubscribe = subscribe(() => {});
  const first = submitClaim(mint, send, () => pending);
  expect(current(mint.id)?.status).toBe('requesting');
  unsubscribe();
  await submitClaim(mint, send, async () => success);
  expect(current(mint.id)).toMatchObject({ status: 'pending', hash });
  await submitClaim(mint, send, async () => success);
  finish(success);
  expect(await first).toBe(true);
  await submitClaim(mint, send, async () => success);
  expect(calls).toBe(1);
  expect(current(mint.id)?.status).toBe('confirmed');
});

test('unknown confirmation retains the hash and can only be rechecked', async () => {
  const target = { ...mint, id: 'unknown' };
  await submitClaim(target, async () => hash, async () => { throw Error('timeout'); });
  expect(current(target.id)).toMatchObject({ status: 'unknown', hash });
  expect(locked(current(target.id))).toBe(true);
  let checked;
  const result = await recheckClaim(target.id, async original => {
    checked = original;
    return success;
  });
  expect(checked).toBe(hash);
  expect(result).toBe(true);
});

test('revert and wallet rejection permit retry', async () => {
  const target = { ...mint, id: 'retry' };
  await submitClaim(target, async () => { throw { cause: { code: 4001 } }; }, async () => success);
  expect(current(target.id)?.status).toBe('failed');
  await submitClaim(target, async () => hash, async () => ({ ...success, status: 'reverted' }));
  expect(current(target.id)).toMatchObject({ status: 'reverted', hash });
  expect(locked(current(target.id))).toBe(false);
});

for (const reason of ['cancelled', 'replaced', 'repriced'] as const) {
  test('tracks replacement hash and outcome for ' + reason, async () => {
    const receipt = { ...success, transactionHash: '0x456' } as const;
    const result = await submitClaim({ ...mint, id: reason }, async () => hash, async (_, notify) => {
      notify({ reason, transactionReceipt: receipt });
      return receipt;
    });
    expect(result).toBe(reason === 'repriced');
    expect(current(reason)).toMatchObject({
      status: reason === 'repriced' ? 'confirmed' : reason,
      hash: receipt.transactionHash
    });
  });
}

test('a different receipt hash without replacement details cannot confirm a claim', async () => {
  const target = { ...mint, id: 'mismatch' };
  const result = await submitClaim(target, async () => hash, async () => ({
    status: 'success', transactionHash: '0x456'
  }));
  expect(result).toBe(false);
  expect(current(target.id)).toMatchObject({ status: 'unknown', hash });
});

test('reload restores an ambiguous send without persisting the error or allowing a duplicate', async () => {
  const target = { ...mint, id: 'ambiguous' };
  const send = jest.fn(async () => { throw Error('transport disconnected'); });
  await submitClaim(target, send, async () => success);
  expect(current(target.id)?.status).toBe('unknown');
  expect(localStorage.getItem('claimxen:v1:ambiguous')).toBe('?');
  const tab = newTab();
  const stop = tab.watchClaim(target);
  const claim = tab.snapshot()[0];
  expect(claim).toMatchObject({ status: 'unknown', hash: undefined });
  await tab.submitClaim(target, send, async () => success);
  expect(send).toHaveBeenCalledTimes(1);
  await tab.recoverClaim(claim, () => false);
  expect(tab.snapshot()[0]).toEqual(claim);
  await tab.recoverClaim(claim, () => true);
  expect(tab.snapshot()).toHaveLength(0);
  expect(send).toHaveBeenCalledTimes(1);
  stop();
});

test('another tab cannot submit or unlock while the wallet or receipt is outstanding', async () => {
  const target = { ...mint, id: 'concurrent' };
  const tab = newTab();
  let resolve!: (value: typeof hash) => void;
  const send = jest.fn(() => new Promise<typeof hash>(done => { resolve = done; }));
  const verified = jest.fn(() => true);
  const first = submitClaim(target, send, async () => {
    window.dispatchEvent(new StorageEvent('storage', { key: 'claimxen:v1:concurrent' }));
    await tab.recoverClaim(tab.snapshot()[0], verified);
    throw Error('timeout');
  });
  await tab.submitClaim(target, send, async () => success);
  const stop = tab.watchClaim(target);
  await tab.recoverClaim(tab.snapshot()[0], verified);
  resolve(hash);
  await first;
  expect(send).toHaveBeenCalledTimes(1);
  expect(verified).not.toHaveBeenCalled();
  expect(tab.snapshot()[0].error).toMatch(/Another tab/);
  expect(tab.snapshot()[0]).toMatchObject({ status: 'unknown', hash });
  await tab.recheckClaim(target.id, async () => success);
  expect(tab.snapshot()[0].status).toBe('confirmed');
  await newTab().submitClaim(target, send, async () => success);
  expect(send).toHaveBeenCalledTimes(1);
  stop();
});

test('missed replacement permits explicit recovery only for the original unresolved hash', async () => {
  const target = { ...mint, id: 'lost' };
  await submitClaim(target, async () => hash, async () => { throw Error('timeout'); });
  const tab = newTab();
  const stop = tab.watchClaim(target);
  const claim = tab.snapshot()[0];
  await tab.recoverClaim(claim, () => false);
  expect(tab.snapshot()[0].hash).toBe(hash);
  await tab.recoverClaim(claim, () => true);
  expect(await tab.submitClaim(target, async () => hash, async () => success)).toBe(true);
  const stale = jest.fn(() => true);
  await recoverClaim(current(target.id)!, stale);
  expect(stale).not.toHaveBeenCalled();
  expect(current(target.id)?.status).toBe('confirmed');
  stop();
});

test('storage failure blocks the wallet request', async () => {
  const send = jest.fn(async () => hash);
  const write = jest.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw Error('quota'); });
  await submitClaim({ ...mint, id: 'quota' }, send, async () => success);
  write.mockRestore();
  expect(send).not.toHaveBeenCalled();
  expect(current('quota')?.error).toMatch(/storage/);
});

test('missing Web Locks fails closed without requesting a transaction', async () => {
  const send = jest.fn(async () => hash);
  Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
  try {
    await submitClaim({ ...mint, id: 'unsupported' }, send, async () => success);
    expect(send).not.toHaveBeenCalled();
    expect(current('unsupported')?.error).toMatch(/Web Locks/);
  } finally {
    Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
  }
});
