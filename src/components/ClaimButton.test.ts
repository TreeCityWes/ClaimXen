import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { vi } from 'vitest';
import { ClaimButton } from './ClaimButton';

vi.mock('wagmi', () => ({ useConfig: () => ({}) }));
vi.mock('@wagmi/core', () => ({ writeContract: vi.fn(), getAccount: vi.fn(), getPublicClient: vi.fn() }));
vi.mock('react', async importOriginal => ({
  ...await importOriginal<typeof import('react')>(),
  // The browser claim registry has no server snapshot. Render its empty state.
  useSyncExternalStore: () => [],
}));

test('an unclaimed direct mint previews the current penalty and remains locked before maturity', () => {
  vi.useFakeTimers();
  try {
    const mint = {
      mintId: 'preview', chainId: 1, type: 'single' as const, owner: '0xabc',
      maturity: new Date('2026-01-01T00:00:00Z'),
    };
    vi.setSystemTime(new Date('2025-12-31T23:59:59Z'));
    const early = renderToStaticMarkup(createElement(ClaimButton, { ...mint, isMatured: false }));
    expect(early).toContain('disabled');
    expect(early).not.toContain('reward cut');
    vi.setSystemTime(new Date('2026-01-07T00:00:00Z'));
    const late = renderToStaticMarkup(createElement(ClaimButton, { ...mint, isMatured: true }));
    expect(late).toContain('Late: reward cut by about 72%');
    expect(late).not.toContain('disabled');
  } finally {
    vi.useRealTimers();
  }
});
