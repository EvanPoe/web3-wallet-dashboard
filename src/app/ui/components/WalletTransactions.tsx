"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import type { ParsedTransactionWithMeta, SignatureResult } from "@solana/web3.js";
import { LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";

type TxRow = {
    signature: string;
    slot: number;
    blockTime?: number | null;
    status: SignatureResult["err"] | null;
    changeSol?: number | null; // net SOL change for the connected account, if derivable
};

export default function WalletTransactions() {
    const { connection } = useConnection();
    const { publicKey, connected } = useWallet();

    const [items, setItems] = useState<TxRow[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Prevent state updates on unmounted component
    const mountedRef = useRef(true);
    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);
    const setSafeState = useCallback(<T,>(setter: (v: T) => void, value: T) => {
        if (mountedRef.current) setter(value);
    }, []);

    const address = useMemo(() => (publicKey ? publicKey.toBase58() : null), [publicKey]);

    const findNetChangeForAccount = (
        tx: ParsedTransactionWithMeta | null,
        account: PublicKey
    ): number | null => {
        if (!tx || !tx.meta) return null;
        const idx = tx.transaction.message.accountKeys.findIndex(
            (k) => k.pubkey.toBase58() === account.toBase58()
        );
        if (idx < 0) return null;

        const pre = tx.meta.preBalances?.[idx];
        const post = tx.meta.postBalances?.[idx];
        if (typeof pre !== "number" || typeof post !== "number") return null;

        return (post - pre) / LAMPORTS_PER_SOL;
    };

    const fetchTransactions = useCallback(async () => {
        if (!publicKey) {
            setSafeState(setItems, []);
            setSafeState(setError, null);
            return;
        }

        setSafeState(setLoading, true);
        setSafeState(setError, null);

        try {
            // 1 Get latest 5 signatures
            const signatures = await connection.getSignaturesForAddress(publicKey, { limit: 5 }, "confirmed");
            if (!signatures.length) {
                setSafeState(setItems, []);
                return;
            }

            const sigStrings = signatures.map((s) => s.signature);

            // 2 Fetch each parsed transaction with throttling
            const parsed: (ParsedTransactionWithMeta | null)[] = [];
            for (const sig of sigStrings) {
                try {
                    // 250ms delay between requests (tune this if needed)
                    await new Promise((r) => setTimeout(r, 250));

                    const tx = await connection.getParsedTransaction(sig, {
                        maxSupportedTransactionVersion: 0,
                        commitment: "confirmed",
                    });
                    parsed.push(tx);
                } catch (err: any) {
                    console.warn(`Fetch failed for ${sig}:`, err.message);
                    parsed.push(null);
                }
            }

            // 3 Build table rows
            const rows: TxRow[] = signatures.map((sigInfo, i) => {
                const tx = parsed[i];
                const changeSol = publicKey ? findNetChangeForAccount(tx, publicKey) : null;
                return {
                    signature: sigInfo.signature,
                    slot: sigInfo.slot,
                    blockTime: sigInfo.blockTime,
                    status: sigInfo.err ?? null,
                    changeSol,
                };
            });

            setSafeState(setItems, rows);
        } catch (e: any) {
            setSafeState(setError, e?.message ?? "Failed to fetch transactions");
            setSafeState(setItems, []);
        } finally {
            setSafeState(setLoading, false);
        }
    }, [connection, publicKey, setSafeState]);


    // Fetch when wallet connects/changes
    useEffect(() => {
        fetchTransactions();
    }, [fetchTransactions]);

    const formatTime = (unix?: number | null) => {
        if (!unix) return "—";
        try {
            return new Date(unix * 1000).toLocaleString();
        } catch {
            return "—";
        }
    };

    const explorerUrl = (sig: string) =>
        `https://explorer.solana.com/tx/${sig}?cluster=devnet`;

    return (
        <section className="p-4 border rounded-lg bg-white/50 dark:bg-black/20">
            <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-semibold">Recent Transactions</h2>
                <div className="flex items-center gap-2">
                    <button
                        className="text-xs px-2 py-1 rounded border hover:bg-gray-50 dark:hover:bg-white/10 disabled:opacity-50"
                        onClick={fetchTransactions}
                        disabled={!connected || loading}
                        title="Refresh latest 5"
                    >
                        Refresh
                    </button>
                </div>
            </div>

            {!connected || !publicKey ? (
                <p className="text-sm text-gray-600">
                    Connect a wallet to view recent transactions.
                </p>
            ) : loading ? (
                <p className="text-sm">Loading…</p>
            ) : error ? (
                <p className="text-sm text-red-600">{error}</p>
            ) : items.length === 0 ? (
                <p className="text-sm text-gray-600">No recent transactions found.</p>
            ) : (
                <ul className="divide-y">
                    {items.map((tx) => {
                        const ok = tx.status === null;
                        const change =
                            typeof tx.changeSol === "number"
                                ? `${tx.changeSol >= 0 ? "+" : ""}${tx.changeSol.toFixed(6)} SOL`
                                : "—";
                        return (
                            <li key={tx.signature} className="py-3">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                    <div className="flex items-center gap-3">
                                        <span
                                            className={`inline-flex items-center text-xs px-2 py-0.5 rounded border ${ok
                                                ? "text-green-700 border-green-300 bg-green-50 dark:bg-green-900/20"
                                                : "text-red-700 border-red-300 bg-red-50 dark:bg-red-900/20"
                                                }`}
                                            title={ok ? "Confirmed" : "Error"}
                                        >
                                            {ok ? "Success" : "Error"}
                                        </span>
                                        <a
                                            href={explorerUrl(tx.signature)}
                                            className="text-sm font-mono text-blue-600 hover:underline break-all"
                                            target="_blank"
                                            rel="noreferrer"
                                            title="View in Solana Explorer (Devnet)"
                                        >
                                            {tx.signature.slice(0, 12)}…{tx.signature.slice(-12)}
                                        </a>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <span className="text-sm tabular-nums" title="Net balance change for this account">
                                            {change}
                                        </span>
                                        <span className="text-xs text-gray-500">{formatTime(tx.blockTime)}</span>
                                    </div>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}