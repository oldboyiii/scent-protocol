// The wallet the visitor connected with, shared by every page.
//
// Many pages talk to the wallet through ethers (`new ethers.BrowserProvider(...)`). They used to read
// `window.ethereum`, which is whichever extension won the race when several are installed (MetaMask and
// Rabby, for example). That is why connecting Rabby could still send transactions to MetaMask.
// WalletSync stores the provider of the wallet that is actually connected, and getEthereum() returns it.
import type { Eip1193Provider } from "ethers";

let selected: Eip1193Provider | null = null;

export function setSelectedProvider(provider: Eip1193Provider | null): void {
  selected = provider;
}

/**
 * The connected wallet's provider, or the browser default when nothing is connected through the site yet.
 * It returns `any` on purpose: it replaces `(window as any).ethereum` in many files that expect that type.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getEthereum(): any {
  if (selected) return selected;
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { ethereum?: Eip1193Provider }).ethereum;
}
