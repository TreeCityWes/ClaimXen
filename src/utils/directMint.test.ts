import { Interface } from 'ethers';
import xenAbi from '../abis/xen_abi.json';
import { parseUserMint } from './directMint';

const xen = new Interface(xenAbi);
const user = '0x00000000000000000000000000000000000000AA';
// Decode real ABI-encoded bytes, so the field order comes from the ABI and not from this test.
const read = (values: unknown[]) =>
  Array.from(xen.decodeFunctionResult('userMints', xen.encodeFunctionResult('userMints', values)));

test('reads every field of a direct mint', () => {
  expect(parseUserMint(read([user, 100, 1700000000, 5000, 2900, 98]), user, 'Ethereum')).toEqual({
    address: user, chain: 'Ethereum', term: 100, maturityTs: 1700000000, rank: 5000, amplifier: 2900, eaaRate: 98,
  });
});

test('a wallet with no mint gives nothing', () => {
  const zero = '0x0000000000000000000000000000000000000000';
  expect(parseUserMint(read([zero, 0, 0, 0, 0, 0]), user, 'Ethereum')).toBeNull();
});

test('the claim call takes no arguments and accepts no payment', () => {
  expect(xen.encodeFunctionData('claimMintReward')).toBe('0x52c7f8dc');
  expect(xen.getFunction('claimMintReward')?.payable).toBe(false);
});
