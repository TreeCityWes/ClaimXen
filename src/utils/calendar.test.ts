import { addVmu } from './cointool';
import { createCalendarEvents, generateICSFile } from './calendar';
import { CointoolMintData, SingleMintData } from '../types';

const mint = { term: 100, maturityTs: 1700000000, rank: 5, amplifier: 2900, eaaRate: 98 };
const single: SingleMintData = { address: '0x0', chain: 'Base', ...mint };
const batch: CointoolMintData = { proxyAddress: '', chain: 'BSC', maturityDate: '2023-11-14', count: 25, ...mint };

test('CoinTool batches keep the chain they were found on', () => {
  const [event] = createCalendarEvents([], [], [batch]);
  expect(event).toMatchObject({ chain: 'BSC', chainId: 56, type: 'cointool' });
  expect(event.description).toContain('25 VMUs mature on BSC');
});

test('a direct mint becomes an event at its maturity time', () => {
  const [event] = createCalendarEvents([], [single], []);
  expect(event).toMatchObject({ chain: 'Base', chainId: 8453, type: 'single' });
  expect(event.start.getTime()).toBe(1700000000 * 1000);
});

test('the calendar file has one entry per mint, in UTC', () => {
  const ics = generateICSFile(createCalendarEvents([], [single], [batch]));
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  expect(ics).toContain('DTSTART:20231114T221320Z');
  expect(ics.startsWith('BEGIN:VCALENDAR')).toBe(true);
  expect(ics.endsWith('END:VCALENDAR')).toBe(true);
});

test('simultaneous mints have distinct UIDs stable across ordering and address casing', () => {
  const a = { ...single, address: '0xABC' };
  const b = { ...single, address: '0xdef' };
  const nft = { chain: 'Base', name: 'NFT', maturityDateTime: new Date(mint.maturityTs * 1000).toISOString(),
    class: '', vmus: '', cRank: '', amp: '', eaa: '', term: '', xenBurned: '', category: '' };
  const events = createCalendarEvents([{ ...nft, tokenId: '1' }, { ...nft, tokenId: '2' }],
    [a, b, { ...a, rank: 6 }, { ...a, chain: 'BSC' }],
    [{ ...batch, salt: '0x00' }, { ...batch, salt: '0x01' }]);
  expect(new Set(generateICSFile(events).match(/^UID:.*$/gm)).size).toBe(8);
  const reordered = createCalendarEvents([], [b, { ...a, address: '0xabc' }], []);
  expect(reordered[1].id).toBe(events[2].id);
});

test('VMUs combine only at the same maturity second within a salt', () => {
  const batches = new Map<number, CointoolMintData>();
  addVmu(batches, batch);
  addVmu(batches, { ...batch, rank: 7 });
  addVmu(batches, { ...batch, maturityTs: batch.maturityTs + 1 });
  expect(Array.from(batches.values()).map(item => [item.maturityTs, item.count]))
    .toEqual([[batch.maturityTs, 2], [batch.maturityTs + 1, 1]]);
});
