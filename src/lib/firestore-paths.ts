import { getDb } from "@/lib/firestore";

export const WALLET_DOC_ID = "app";

export function walletDoc() {
  return getDb().collection("wallet_balance").doc(WALLET_DOC_ID);
}

export function txCol() {
  return getDb().collection("transactions");
}

export function billsCol() {
  return getDb().collection("bills");
}
