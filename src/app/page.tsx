import WalletInfo from "./ui/components/WalletInfo";
import WalletTransactions from "./ui/components/WalletTransactions";

export default function Home() {
  return (
    <main className="p-4 sm:p-6 space-y-6">
      <section>
        <h1 className="text-2xl font-bold">Main Content Area</h1>
        <p>Your wallet dashboard content will go here.</p>
      </section>

      <WalletInfo />
      <WalletTransactions />
    </main>
  );
}
