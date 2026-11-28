"use client";

import { useEffect } from "react";
import { useAccount } from "wagmi";
import type { Eip1193Provider } from "ethers";
import { setSelectedProvider } from "@/utils/walletProvider";

/**
 * Keeps the shared wallet provider in step with the wallet wagmi is connected to, so transactions are
 * always sent to the wallet the visitor picked. Renders nothing. Place it inside WagmiProvider.
 */
export default function WalletSync() {
  const { connector, isConnected } = useAccount();

  useEffect(() => {
    let live = true;
    if (!isConnected || !connector) {
      setSelectedProvider(null);
      return;
    }
    connector
      .getProvider()
      .then((p) => {
        if (live) setSelectedProvider(p as Eip1193Provider);
      })
      .catch(() => {
        if (live) setSelectedProvider(null);
      });
    return () => {
      live = false;
    };
  }, [connector, isConnected]);

  return null;
}
