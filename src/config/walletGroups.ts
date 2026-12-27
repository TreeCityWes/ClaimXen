import {
  base, coinbaseWallet, injectedWallet, metaMaskWallet, rainbowWallet, safeWallet, walletConnectWallet,
} from '@rainbow-me/rainbowkit/wallets';

// RainbowKit's default list includes Base but omits its separate Coinbase Wallet connector.
export function walletGroups(hasProjectId: boolean, hasInjectedProvider: boolean) {
  const wallets = hasProjectId
    ? [safeWallet, rainbowWallet, base, metaMaskWallet, coinbaseWallet, walletConnectWallet]
    : hasInjectedProvider ? [injectedWallet, coinbaseWallet] : [coinbaseWallet];
  return [{ groupName: 'Popular', wallets }];
}
