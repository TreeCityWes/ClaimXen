import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { getAccount, writeContract, getPublicClient } from '@wagmi/core';
import { useConfig } from 'wagmi';
import { Lock, Unlock, Loader2 } from 'lucide-react';
import xenAbi from '../abis/xen_abi.json';
import { CHAINS } from '../config/chains';
import { latePenaltyPct } from '../utils/penalty';
import { locked, recheckClaim, recoverClaim, watchClaim, snapshot, submitClaim, subscribe, WaitForReceipt } from '../utils/claims';
import { claimBlocker } from '../utils/claim';

interface ClaimButtonProps {
  mintId: string;
  chainId: number;
  type: 'single' | 'xenft' | 'cointool';
  isMatured: boolean;
  maturity: Date;
  owner?: string;
  onSuccess?: () => void;
}

export const ClaimButton: React.FC<ClaimButtonProps> = ({ mintId, chainId, type, isMatured, maturity, owner, onSuccess }) => {
  const wagmiConfig = useConfig();
  const claim = useSyncExternalStore(subscribe, snapshot).find(item => item.id === mintId);
  const claiming = claim?.status === 'requesting' || claim?.status === 'pending';
  const [problem, setProblem] = useState<string | null>(null);

  const chainName = Object.keys(CHAINS).find(name => CHAINS[name].chainId === chainId);
  const chain = chainName ? CHAINS[chainName] : null;

  useEffect(() => {
    if (type === 'single' && owner && chain) {
      return watchClaim({ id: mintId, owner, chainId, chainName: chain.name });
    }
  }, [mintId, owner, chainId, chain, type]);

  const handleRecovery = async () => {
    if (!claim) return;
    setProblem(null);
    await recoverClaim(claim, () => {
      const blocker = claimBlocker(claim, getAccount(wagmiConfig));
      if (blocker) {
        setProblem(blocker);
        return false;
      }
      return window.confirm(
        `Check wallet activity for ${claim.owner} on ${claim.chainName}, including any replacements.\n` +
        (claim.hash ? `Original transaction: ${claim.hash}\n` : 'No transaction hash was returned.\n') +
        'Retrying could cost extra gas. Only unlock if you verified no claim is pending or succeeded. ' +
        'This will not send a transaction. Unlock for a manual retry?'
      );
    });
  };

  const handleClaim = async () => {
    if (!chain || !isMatured || type !== 'single') return;

    const wait: WaitForReceipt = (hash, onReplaced) => {
      const client = getPublicClient(wagmiConfig, { chainId });
      if (!client) throw new Error('Missing network client');
      return client.waitForTransactionReceipt({ hash, onReplaced, timeout: 120000 });
    };
    const refresh = () => {
      const wallet = getAccount(wagmiConfig);
      if (!claimBlocker({ owner, chainId, chainName: chain.name }, wallet)) onSuccess?.();
    };
    if (claim?.status === 'unknown') {
      if (await recheckClaim(mintId, wait)) refresh();
      return;
    }
    if (locked(claim)) return;
    const blocker = claimBlocker({ owner, chainId, chainName: chain.name }, getAccount(wagmiConfig));
    setProblem(blocker);
    if (blocker || !owner) return;

    const cut = latePenaltyPct(maturity);
    if (cut > 0 && !window.confirm(
      `XEN cuts the reward for late claims. This one is cut by about ${cut}%. ` +
      `You would receive about ${100 - cut}% of it. Claim anyway?`
    )) return;

    const confirmed = await submitClaim(
      { id: mintId, owner, chainId, chainName: chain.name },
      () => writeContract(wagmiConfig, {
        address: chain.xenContract as `0x${string}`,
        abi: xenAbi as any,
        functionName: 'claimMintReward',
        args: [],
        chainId,
        account: owner as `0x${string}`,
      }),
      wait
    );
    if (confirmed) refresh();
  };

  if (type !== 'single') {
    return (
      <div className="text-xs text-gray-500 italic">
        {type === 'xenft' ? 'Claim via XENFT' : 'Claim via CoinTool'}
      </div>
    );
  }

  const penalty = isMatured ? latePenaltyPct(maturity) : 0;

  return (
    <>
    <button
      onClick={handleClaim}
      disabled={!chain || !isMatured || claiming || claim?.status === 'confirmed' || (claim?.status === 'unknown' && !claim.hash)}
      className={`
        relative px-3 py-1.5 rounded-md text-xs font-medium
        transition-all duration-200
        ${isMatured 
          ? 'bg-green-500/20 text-green-400 hover:bg-green-500/30 border border-green-500/30' 
          : 'bg-gray-800/50 text-gray-500 cursor-not-allowed border border-gray-700/50'
        }
        ${claiming ? 'animate-pulse' : ''}
      `}
    >
      <div className="flex items-center gap-1.5">
        {claiming ? (
          <>
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>Claiming...</span>
          </>
        ) : claim?.status === 'unknown' ? (
          <span>{claim.hash ? 'Recheck receipt' : 'Submission unknown'}</span>
        ) : claim?.status === 'confirmed' ? (
          <span>Claimed</span>
        ) : isMatured ? (
          <>
            <Unlock className="w-3 h-3" />
            <span>Claim</span>
          </>
        ) : (
          <>
            <Lock className="w-3 h-3" />
            <span>Locked</span>
          </>
        )}
      </div>
    </button>
    {claim?.status === 'unknown' && (
      <button type="button" className="block mt-2 text-xs text-yellow-400 underline" onClick={handleRecovery}>
        Unlock after checking wallet
      </button>
    )}
    {penalty > 0 && (
      <p className="mt-1 text-xs text-yellow-500">Late: reward cut by about {penalty}%</p>
    )}
    {problem && (
      <p role="alert" className="mt-1 max-w-xs whitespace-normal text-xs text-red-400">{problem}</p>
    )}
    </>
  );
}; 