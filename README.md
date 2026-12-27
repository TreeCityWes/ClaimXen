# ClaimXen (XEN Calendar)

The source of [claimxen.com](https://www.claimxen.com). Vercel deploys `master`.

A modern web application that allows XEN Crypto users to connect their wallet and export all their active mints to a calendar file. The app supports XenFTs, single mints, and Cointool bulk mints across multiple EVM chains.

## Features

- 🔗 **Wallet Connection**: Connect using RainbowKit with support for multiple wallets
- 🌐 **Multi-Chain Support**: Switch between 10 EVM chains directly in your wallet
- 🔌 **Public RPCs**: Reads mints through the public RPC endpoints in `src/config/chains.ts`, so those providers see the wallet address you scan
- 📊 **Comprehensive Mint Detection**:
  - XenFT mints
  - Single XEN mints
  - Cointool batch mints
- 📅 **Calendar Export**: Export all your mints to an ICS file compatible with Google Calendar, Apple Calendar, and more
- 🎨 **Modern UI**: Clean, responsive interface built with React and Tailwind CSS

## Supported Chains

- Ethereum
- BSC (Binance Smart Chain)
- Polygon
- Avalanche
- Ethereum PoW
- Fantom
- PulseChain
- Optimism
- Base
- OKX Chain (no XENFTs)

## Getting Started

### Prerequisites

- Node.js 24 and npm
- A Web3 wallet (MetaMask, Rainbow, etc.)

### Installation

1. Clone the repository:
```bash
git clone https://github.com/TreeCityWes/ClaimXen.git
cd ClaimXen
```

2. Install dependencies:
```bash
npm ci
```

3. (Optional) Create a `.env` file in the root directory for your own WalletConnect project ID:
```env
REACT_APP_WALLETCONNECT_PROJECT_ID=your_project_id_here
```

Use a **public project ID** from [Reown](https://cloud.reown.com). Never supply a private key. Without an ID the site offers installed browser wallets and Coinbase Wallet. On Vercel, set the ID in the Production environment and rebuild. The build also accepts `VITE_WALLETCONNECT_PROJECT_ID` if the original variable is blank. Verify the wallet picker offers MetaMask, Coinbase Wallet and WalletConnect in a browser without extensions, then check QR pairing and mobile handoff without signing.

4. Start the development server:
```bash
npm start
```

The app will open at [http://localhost:3000](http://localhost:3000)

## Usage

1. **Connect Your Wallet**: Click the "Connect Wallet" button and choose your preferred wallet
2. **Switch Network**: Use the network switcher to change to your desired chain, or switch directly in your wallet
3. **Fetch Mints**: Click "Fetch Mints on [Network]" to load your mints for the current network
4. **Review**: View all your mints in the table with maturity dates and time remaining
5. **Export**: Click "Export to Calendar" to download an ICS file
6. **Import**: Import the ICS file into your preferred calendar application

If a network can't be read, the app says so. That does not mean you have no mints there.

## Building for Production

```bash
npm test        # unit tests
npm run build   # type check, then build into build/
```

Security headers live in `vercel.json`. Its Content-Security-Policy lists every host the page may contact, so **when you add or change an RPC, add it to `connect-src` there too**, or browsers will block it. The local dev server does not send these headers.

## Technology Stack

- **React** with TypeScript, built with **Vite**
- **Wagmi** & **RainbowKit** for Web3 integration
- **Ethers.js** for blockchain interactions
- **Tailwind CSS** for styling
- **Lucide React** for icons
- **date-fns** for date formatting

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

This project is licensed under the MIT License.

## Acknowledgments

- Inspired by the original Python XenFT export tool by TreeCityWes.eth
- XEN Crypto community for the amazing protocol
