import { claimBlocker, claimErrorMessage } from './claim';
import { createCalendarEvents } from './calendar';

const owner = '0x00000000000000000000000000000000000000aA';
const other = '0x00000000000000000000000000000000000000bB';
const mint = { owner, chainId: 8453, chainName: 'Base' };

test('the owner on the right network can claim, whatever the letter case', () => {
  expect(claimBlocker(mint, { address: owner, chainId: 8453 })).toBeNull();
  expect(claimBlocker(mint, { address: owner.toLowerCase(), chainId: 8453 })).toBeNull();
});

test('any other account is refused', () => {
  expect(claimBlocker(mint, { address: other, chainId: 8453 })).toMatch(/another account/);
  expect(claimBlocker({ ...mint, owner: undefined }, { address: other, chainId: 8453 })).toMatch(/another account/);
  expect(claimBlocker(mint, {})).toMatch(/Connect your wallet/);
});

test('a wallet on another network is told which one to use', () => {
  expect(claimBlocker(mint, { address: owner, chainId: 1 })).toMatch(/Switch it to Base/);
});

test('a direct mint event carries the account it was read for', () => {
  const single = { address: owner, chain: 'Base', term: 1, maturityTs: 1700000000, rank: 1, amplifier: 1, eaaRate: 1 };
  expect(createCalendarEvents([], [single], [])[0].owner).toBe(owner);
});

test('explains errors, including wrapped ones', () => {
  const wrap = (cause: object) => ({ name: 'ContractFunctionExecutionError', shortMessage: 'outer', cause });
  expect(claimErrorMessage(wrap({ name: 'UserRejectedRequestError' }), 'Base')).toMatch(/declined/);
  expect(claimErrorMessage({ code: 4001 }, 'Base')).toMatch(/declined/);
  expect(claimErrorMessage(wrap({ name: 'ChainMismatchError' }), 'Base')).toMatch(/Switch it to Base/);
  expect(claimErrorMessage({ name: 'ConnectorAccountNotFoundError' }, 'Base')).toMatch(/owns this mint/);
  expect(claimErrorMessage({ shortMessage: 'Out of gas.' }, 'Base')).toBe('Claim failed: Out of gas.');
  expect(claimErrorMessage(undefined, 'Base')).toBe('Claim failed. Please try again.');
});
