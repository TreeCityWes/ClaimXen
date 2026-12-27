import React, { useSyncExternalStore } from 'react';
import { snapshot, subscribe } from '../utils/claims';

const messages = {
  requesting: 'Approve the claim in your wallet.',
  pending: 'Waiting for confirmation.',
  unknown: 'This claim may have been sent. Check your wallet for pending or completed claims and replacements before unlocking.',
  confirmed: 'Claim confirmed.',
  reverted: 'Claim reverted. Check your wallet before retrying.',
  cancelled: 'Claim cancelled in your wallet.',
  replaced: 'Another transaction replaced the claim. Check your wallet before retrying.',
  failed: 'Claim failed.'
};

export function ClaimStatus({ owner, chainId }: { owner: string; chainId: number }) {
  const claims = useSyncExternalStore(subscribe, snapshot);
  return <>
    {claims.filter(c => c.chainId === chainId && c.owner.toLowerCase() === owner.toLowerCase()).map(c =>
      <div key={c.id} role="status" className="mb-4 break-all text-sm text-gray-200">
        {c.chainName} &mdash; {c.error ?? messages[c.status]}
        {c.hash && <code className="block select-all">{c.hash}</code>}
      </div>
    )}
  </>;
}
