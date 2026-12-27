import { locked, recheckClaim, snapshot, submitClaim, subscribe } from './claims';

const mint = { id: 'one', owner: '0xabc', chainId: 1, chainName: 'Ethereum' };
const hash = '0x123';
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
  await submitClaim(target, async () => { throw Error('declined'); }, async () => success);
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
