// The contract pays the account that sends the claim, so only the mint's owner may send it.
// Returns what to tell the user if the connected wallet can't claim this mint, or null if it can.
export function claimBlocker(
  mint: { owner?: string; chainId: number; chainName: string },
  wallet: { address?: string; chainId?: number }
): string | null {
  if (!wallet.address) return 'Connect your wallet to claim.';
  if (!mint.owner || mint.owner.toLowerCase() !== wallet.address.toLowerCase()) {
    return 'This mint belongs to another account. Switch your wallet to that account, or scan again.';
  }
  if (wallet.chainId !== mint.chainId) return wrongNetwork(mint.chainName);
  return null;
}

// Turns an error from sending a claim into a message for the user.
export function unsentReason(error: unknown, chainName: string): string | undefined {
  // viem and wagmi wrap the original error, so look through the causes.
  for (let e = error as any, depth = 0; e && depth < 10; e = e.cause, depth++) {
    if (e.name === 'UserRejectedRequestError' || e.code === 4001) {
      return 'You declined the request in your wallet. Nothing was sent.';
    }
    if (e.name === 'ChainMismatchError' || e.name === 'ConnectorChainMismatchError') {
      return wrongNetwork(chainName);
    }
    if (e.name === 'ConnectorAccountNotFoundError') {
      return "Your wallet isn't connected to the account that owns this mint. Switch to it and try again.";
    }
  }
  return undefined;
}

export function claimErrorMessage(error: unknown, chainName: string): string {
  const known = unsentReason(error, chainName);
  if (known) return known;
  const reason = (error as any)?.shortMessage || (error as any)?.message;
  return reason ? `Claim failed: ${reason}` : 'Claim failed. Please try again.';
}

const wrongNetwork = (chainName: string) =>
  `Your wallet is on another network. Switch it to ${chainName} and try again.`;
