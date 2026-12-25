import React, { useState } from 'react';
import { getAccount, writeContract, waitForTransactionReceipt } from '@wagmi/core';
import { useConfig } from 'wagmi';
import { Zap, Lock, Unlock, Loader2 } from 'lucide-react';
import xenAbi from '../abis/xen_abi.json';
import { CHAINS } from '../config/chains';
import { latePenaltyPct } from '../utils/penalty';
import { claimBlocker, claimErrorMessage } from '../utils/claim';

interface ClaimButtonProps {
  chainId: number;
  type: 'single' | 'xenft' | 'cointool';
  isMatured: boolean;
  maturity: Date;
  owner?: string;
  onSuccess?: () => void;
}

export const ClaimButton: React.FC<ClaimButtonProps> = ({ chainId, type, isMatured, maturity, owner, onSuccess }) => {
  const wagmiConfig = useConfig();
  const [claiming, setClaiming] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const chainName = Object.keys(CHAINS).find(name => CHAINS[name].chainId === chainId);
  const chain = chainName ? CHAINS[chainName] : null;

  const handleClaim = async () => {
    if (!chain || !isMatured || type !== 'single') return;

    const blocker = claimBlocker({ owner, chainId, chainName: chain.name }, getAccount(wagmiConfig));
    setProblem(blocker);
    if (blocker) return;

    const cut = latePenaltyPct(maturity);
    if (cut > 0 && !window.confirm(
      `XEN cuts the reward for late claims. This one is cut by about ${cut}%. ` +
      `You would receive about ${100 - cut}% of it. Claim anyway?`
    )) return;

    setClaiming(true);
    let sent = false;
    try {
      const hash = await writeContract(wagmiConfig, {
        address: chain.xenContract as `0x${string}`,
        abi: xenAbi as any,
        functionName: 'claimMintReward',
        args: [],
        chainId,
        account: owner as `0x${string}`,
      });

      sent = true;
      setTxHash(hash);
      
      // Wait for transaction
      await waitForTransactionReceipt(wagmiConfig, {
        hash,
        chainId,
      });

      if (onSuccess) {
        onSuccess();
      }
    } catch (error) {
      console.error('Claim failed:', error);
      setProblem(sent
        ? "The claim was sent, but we couldn't confirm that it went through. Check it in your wallet before trying again."
        : claimErrorMessage(error, chain.name));
    } finally {
      setClaiming(false);
    }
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
      disabled={!isMatured || claiming}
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
    {penalty > 0 && (
      <p className="mt-1 text-xs text-yellow-500">Late: reward cut by about {penalty}%</p>
    )}
    {problem && (
      <p role="alert" className="mt-1 max-w-xs whitespace-normal text-xs text-red-400">{problem}</p>
    )}
    </>
  );
}; 