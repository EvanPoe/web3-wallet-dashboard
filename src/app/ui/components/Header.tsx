"use client";
import React from "react";
import dynamic from 'next/dynamic';

const WalletMultiButton = dynamic(
    () => import('@solana/wallet-adapter-react-ui').then(mod => mod.WalletMultiButton),
    { ssr: false }
);

export default function Header() {
    return (
        <header className="p-4 border-b">
            <nav className="container mx-auto flex justify-between items-center">
                <h1 className="text-xl font-bold">Web3 Wallet Dashboard (WIP)</h1>
                <WalletMultiButton />
            </nav>
        </header>
    )
}