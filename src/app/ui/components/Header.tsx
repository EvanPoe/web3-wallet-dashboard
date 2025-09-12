import React from "react";

export default function Header() {
    return (
        <header className="p-4 border-b">
            <nav className="container mx-auto flex justify-between items-center">
                <h1 className="text-xl font-bold">Web3 Wallet Dashboard (WIP)</h1>
                <button className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded">
                    Connect Wallet
                </button>
            </nav>
        </header>
    )
}