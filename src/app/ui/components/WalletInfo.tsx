"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";

export default function WalletInfo() {
    const { connection } = useConnection();
    const { publicKey, connected } = useWallet();

    const [balanceSol, setBalanceSol] = useState<number | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const address = useMemo(() => (publicKey ? publicKey.toBase58() : null), [publicKey]);
    const shortAddress = useMemo(() => {
        if (!address) return null;
        return `${address.slice(0, 4)}...${address.slice(-4)}`;
    }, [address]);

    const fetchBalance = useCallback(async () => {
        if (!publicKey) {
            setBalanceSol(null);
            setError(null);
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const lamports = await connection.getBalance(publicKey, { commitment: "confirmed" });
            setBalanceSol(lamports / LAMPORTS_PER_SOL);
        } catch (e: any) {
            setError(e?.message ?? "Failed to fetch balance");
            setBalanceSol(null);
        } finally {
            setLoading(false);
        }
    }, [connection, publicKey]);

    useEffect(() => {
        // Auto-fetch when a wallet connects or changes
        fetchBalance();
    }, [fetchBalance]);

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