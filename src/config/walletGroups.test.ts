import { coinbaseWallet, injectedWallet, metaMaskWallet, walletConnectWallet } from '@rainbow-me/rainbowkit/wallets';
import { walletGroups } from './walletGroups';
import { vi } from 'vitest';

afterEach(() => { vi.unstubAllGlobals(); });

test.each(['iPhone', 'Android'])('MetaMask hands off on %s without a desktop QR prompt', userAgent => {
  vi.stubGlobal('navigator', { userAgent });
  const wallet = metaMaskWallet({ projectId: 'offline-test' });
  expect(wallet.mobile?.getUri?.('wc:example')).toBe('wc:example');
  expect(wallet.qrCode).toBeUndefined();
  expect(coinbaseWallet({ appName: 'XEN Calendar' }).downloadUrls?.mobile).toMatch(/^https:/);
});

test('desktop MetaMask provides an encoded QR link without an extension', () => {
  const uri = 'wc:example?test=1&other=2';
  const link = metaMaskWallet({ projectId: 'offline-test' }).qrCode?.getUri?.(uri);
  expect(link && new URL(link).searchParams.get('uri')).toBe(uri);
});

test('configured wallets include QR, MetaMask and Coinbase even without extensions', () => {
  expect(walletGroups(true, false)[0].wallets).toEqual(
    expect.arrayContaining([walletConnectWallet, metaMaskWallet, coinbaseWallet])
  );
});

test('without a project ID only local options are offered, including in-app injection', () => {
  expect(walletGroups(false, false)[0].wallets).toEqual([coinbaseWallet]);
  expect(walletGroups(false, true)[0].wallets).toEqual([injectedWallet, coinbaseWallet]);
});
