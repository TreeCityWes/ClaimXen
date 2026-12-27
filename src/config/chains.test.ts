import { getAddress } from 'ethers';
import { CHAINS } from './chains';

const chains = Object.values(CHAINS);

test('every chain has a unique id, an https RPC and valid addresses', () => {
  expect(new Set(chains.map(c => c.chainId)).size).toBe(chains.length);
  for (const c of chains) {
    expect(c.rpcUrl).toMatch(/^https:\/\//);
    for (const address of [c.xenContract, c.xenftContract, c.cointoolContract]) {
      if (address) expect(() => getAddress(address)).not.toThrow();
    }
  }
});

test('OKX Chain has no XENFT contract, because XEN publishes none there', () => {
  expect(CHAINS['OKX Chain'].xenftContract).toBeUndefined();
});
