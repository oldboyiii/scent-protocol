// frontend/src/components/Providers.tsx
"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import WalletSync from "@/components/WalletSync";
import NetworkWarning from "@/components/NetworkWarning";
import { config } from "@/config/wagmi";
import { NotificationsProvider } from "@/components/ui/Notifications";
import { useState } from "react";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <WalletSync />
        <NetworkWarning />
        <NotificationsProvider>{children}</NotificationsProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
