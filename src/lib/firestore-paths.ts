import { getDb } from "@/lib/firestore";

export const WALLET_ID = "main";

export function walletDoc() {
  return getDb().collection("wallets").doc(WALLET_ID);
}

export function txCol() {
  return walletDoc().collection("transactions");
}

export function billsCol() {
  return walletDoc().collection("bills");
}
