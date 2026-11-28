"use client";

import { useEffect } from "react";
import { useAccount, useWalletClient } from "wagmi";
import type { Eip1193Provider } from "ethers";
import { setSelectedProvider } from "@/utils/walletProvider";

/**
 * Keeps the shared wallet provider in step with the wallet wagmi is connected to, so transactions are
 * always sent to the wallet the visitor picked. Renders nothing. Place it inside WagmiProvider.
 *
 * In wagmi v2 the correct way to get the EIP-1193 provider is through useWalletClient(),
 * whose `transport` object implements the EIP-1193 request() interface.
 */
export default function WalletSync() {
  const { isConnected } = useAccount();
  const { data: walletClient } = useWalletClient();

  useEffect(() => {
    if (!isConnected || !walletClient) {
      setSelectedProvider(null);
      return;
    }
    // walletClient.transport is EIP-1193 compatible ({ request(args) })
    const provider = walletClient.transport as unknown as Eip1193Provider;
    setSelectedProvider(provider);
  }, [isConnected, walletClient]);

  return null;
}
