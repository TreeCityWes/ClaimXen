import { connectorsForWallets, getDefaultConfig } from '@rainbow-me/rainbowkit';
import { coinbaseWallet, injectedWallet } from '@rainbow-me/rainbowkit/wallets';
import {
  mainnet,
  bsc,
  polygon,
  avalanche,
  fantom,
  optimism,
  base,
} from 'wagmi/chains';
import { createConfig, http } from 'wagmi';
import type { Chain } from 'viem';
import { CHAINS } from './chains';

const rpcUrl = (chainId: number): string => {
  const chain = Object.values(CHAINS).find(c => c.chainId === chainId);
  if (!chain) throw new Error(`No RPC configured for chain ${chainId}`);
  return chain.rpcUrl;
};

// Wallets that don't know a chain are offered its default RPC, so make that the one this site uses.
const withSiteRpc = <T extends Omit<Chain, 'rpcUrls'>>(chain: T) => ({
  ...chain,
  rpcUrls: { default: { http: [rpcUrl(chain.id)] } },
});

// Custom chains
const pulsechain = {
  id: 369,
  name: 'PulseChain',
  nativeCurrency: {
    decimals: 18,
    name: 'Pulse',
    symbol: 'PLS',
  },
  blockExplorers: {
    default: { name: 'PulseScan', url: 'https://scan.pulsechain.com' },
  },
} as const;

const ethereumPoW = {
  id: 10001,
  name: 'Ethereum PoW',
  nativeCurrency: {
    decimals: 18,
    name: 'ETHW',
    symbol: 'ETHW',
  },
} as const;

const okxChain = {
  id: 66,
  name: 'OKX Chain',
  nativeCurrency: {
    decimals: 18,
    name: 'OKT',
    symbol: 'OKT',
  },
  blockExplorers: {
    default: { name: 'OKLink', url: 'https://www.oklink.com/okc' },
  },
} as const;

const chains = [
  withSiteRpc(mainnet),
  withSiteRpc(bsc),
  withSiteRpc(polygon),
  withSiteRpc(avalanche),
  withSiteRpc({
    ...fantom,
    blockExplorers: {
      default: { name: 'Fantom Explorer', url: 'https://explorer.fantom.network' },
    },
  }),
  withSiteRpc(optimism),
  withSiteRpc(base),
  withSiteRpc(pulsechain),
  withSiteRpc(ethereumPoW),
  withSiteRpc(okxChain),
] as const;

const transports = Object.fromEntries(
  chains.map(chain => [
    chain.id,
    http(rpcUrl(chain.id), {
      batch: true,
      timeout: 30000,
      retryCount: 3,
      retryDelay: 1000,
    }),
  ])
) as Record<(typeof chains)[number]['id'], ReturnType<typeof http>>;

const appName = 'XEN Calendar';

// From https://cloud.reown.com. Rainbow, MetaMask's QR code and WalletConnect need it. Without it,
// offer only what works: installed browser wallets, which are found automatically, and Coinbase.
const projectId = process.env.REACT_APP_WALLETCONNECT_PROJECT_ID;

export const config = projectId
  ? getDefaultConfig({ appName, projectId, chains, transports })
  : createConfig({
      chains,
      transports,
      connectors: connectorsForWallets(
        [{
          groupName: 'Popular',
          // Covers wallets that don't announce themselves, such as older in-app browsers.
          wallets: 'ethereum' in window ? [injectedWallet, coinbaseWallet] : [coinbaseWallet],
        }],
        { appName, projectId: '' }
      ),
    });
