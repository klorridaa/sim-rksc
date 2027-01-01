import { getDb } from "@/lib/firestore";

export function txCol() {
  return getDb().collection("transactions");
}

export function billsCol() {
  return getDb().collection("bills");
}
