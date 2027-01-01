import {
  ArrowLeftRight,
  ArrowUpRight,
  BriefcaseBusiness,
  ClipboardList,
  LayoutDashboard,
  MessageCircle,
  QrCode,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";

// Alur navigasi utama (shared). Member: read-only, tanpa Pengaturan/Sistem.
export const KASKELAS_NAV = [
  { href: "/dashboard", label: "Dashboard", short: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/admin/siswa", label: "Daftar Anggota", short: "Anggota", icon: Users },
  { href: "/dashboard/admin/kas", label: "Kas Harian", short: "Kas", icon: Wallet },
  { href: "/dashboard/admin/rekap", label: "Rekap & Tunggakan", short: "Rekap", icon: ClipboardList },
  { href: "/dashboard/admin/dompet", label: "Dompet", short: "Dompet", icon: BriefcaseBusiness },
  { href: "/dashboard/admin/penarikan", label: "Riwayat Penarikan", short: "Penarikan", icon: ArrowUpRight },
  { href: "/dashboard/admin/pengaturan", label: "Pengaturan", short: "Setting", icon: Settings },
] as const;

export const MEMBER_NAV = KASKELAS_NAV.filter((i) =>
  ["/dashboard", "/dashboard/admin/siswa", "/dashboard/admin/rekap", "/dashboard/admin/dompet", "/dashboard/admin/penarikan"].includes(i.href)
);

// Fitur inti SIM Kas Kelas yang dipertahankan.
export const ADMIN_NAV = [
  { href: "/dashboard/admin/verifikasi", label: "Verifikasi", short: "Verif", icon: ShieldCheck },
  { href: "/dashboard/admin/transaksi", label: "Transaksi", short: "Tx", icon: ArrowLeftRight },
  { href: "/dashboard/admin/qris", label: "Kelola QRIS", short: "QRIS", icon: QrCode },
  { href: "/dashboard/admin/whatsapp", label: "Kelola WhatsApp", short: "WhatsApp", icon: MessageCircle },
] as const;

export type AdminNotifications = {
  hasPendingVerif: boolean;
  hasPendingUsers: boolean;
};

export function hasNotification(href: string, n: AdminNotifications) {
  if (href === "/dashboard/admin/verifikasi") return n.hasPendingVerif;
  if (href === "/dashboard/admin/siswa") return n.hasPendingUsers;
  return false;
}
