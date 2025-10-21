"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { AccountInfo, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";

export default function WalletInfo() {
    const { connection } = useConnection();
    const { publicKey, connected } = useWallet();

    const [balanceSol, setBalanceSol] = useState<number | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Track mounted status to avoid setting state after unmount
    const mountedRef = useRef(true);
    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    const address = useMemo(() => (publicKey ? publicKey.toBase58() : null), [publicKey]);
    const shortAddress = useMemo(() => {
        if (!address) return null;
        return `${address.slice(0, 4)}...${address.slice(-4)}`;
    }, [address]);

    const setSafeState = useCallback(<T,>(setter: (v: T) => void, value: T) => {
        if (mountedRef.current) setter(value);
    }, []);

    const fetchBalance = useCallback(async () => {
        if (!publicKey) {
            setSafeState(setBalanceSol, null);
            setSafeState(setError, null);
            return;
        }
        setSafeState(setLoading, true);
        setSafeState(setError, null);
        try {
            const lamports = await connection.getBalance(publicKey, { commitment: "confirmed" });
            setSafeState(setBalanceSol, lamports / LAMPORTS_PER_SOL);
        } catch (e: any) {
            setSafeState(setError, e?.message ?? "Failed to fetch balance");
            setSafeState(setBalanceSol, null);
        } finally {
            setSafeState(setLoading, false);
        }
    }, [connection, publicKey, setSafeState]);

    // Initial/whenever wallet changes, fetch once
    useEffect(() => {
        fetchBalance();
    }, [fetchBalance]);

    // Subscribe to real-time balance updates
    useEffect(() => {
        if (!publicKey) return;

        let subId: number | undefined;

        // Helper to parse lamports from account info
        const updateFromAccountInfo = (info: AccountInfo<Buffer>) => {
            const lamports = info.lamports ?? 0;
            setSafeState(setBalanceSol, lamports / LAMPORTS_PER_SOL);
        };

        (async () => {
            try {
                // Do an immediate fetch to have the latest before subscription fires
                await fetchBalance();

                subId = connection.onAccountChange(
                    publicKey as PublicKey,
                    (accountInfo) => {
                        // Update on each account change notification
                        updateFromAccountInfo(accountInfo);
                    },
                    "confirmed"
                );
            } catch (e: any) {
                setSafeState(setError, e?.message ?? "Failed to subscribe to balance changes");
            }
        })();

        return () => {
            // Cleanup when component unmounts
            // ALWAYS return cleanup function from useEffect
            if (subId !== undefined) {
                connection.removeAccountChangeListener(subId).catch(() => {});
            }
        };
    }, [connection, publicKey, fetchBalance, setSafeState]);

    return (
        <section className="p-4 border rounded-lg bg-white/50 dark:bg-black/20">
            <h2 className="text-lg font-semibold mb-2">Wallet</h2>

            {!connected || !publicKey ? (
                <p className="text-sm text-gray-600">
                    No wallet connected. Use the “Connect Wallet” button in the header.
                </p>
            ) : (
                <div className="space-y-2">
                    <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-500">Address:</span>
                        <span className="font-mono text-sm">{shortAddress}</span>
                        <button
                            className="text-xs px-2 py-1 rounded border hover:bg-gray-50 dark:hover:bg-white/10"
                            onClick={() => address && navigator.clipboard.writeText(address)}
                            title="Copy full address"
                        >
                            Copy
                        </button>
                    </div>

                    <div className="flex items-center gap-3">
                        <span className="text-sm text-gray-500">Balance (Devnet):</span>
                        {loading ? (
                            <span className="text-sm">Fetching…</span>
                        ) : error ? (
                            <span className="text-sm text-red-600">{error}</span>
                        ) : balanceSol !== null ? (
                            <span className="text-sm font-medium">
                                {balanceSol.toLocaleString(undefined, { maximumFractionDigits: 4 })} SOL
                            </span>
                        ) : (
                            <span className="text-sm">—</span>
                        )}
                        <button
                            className="text-xs px-2 py-1 rounded border hover:bg-gray-50 dark:hover:bg-white/10 disabled:opacity-50"
                            onClick={fetchBalance}
                            disabled={!connected || loading}
                        >
                            Refresh
                        </button>
                    </div>
                </div>
            )}
        </section>
    );
}