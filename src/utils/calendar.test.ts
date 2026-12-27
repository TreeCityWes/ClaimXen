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
