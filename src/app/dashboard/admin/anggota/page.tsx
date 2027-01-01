import { redirect } from "next/navigation";

export default function AdminAnggotaRedirect() {
  redirect("/dashboard/admin/siswa");
}
