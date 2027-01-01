import {
  ArrowUpRight,
  BriefcaseBusiness,
  ClipboardList,
  LayoutDashboard,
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
  { href: "/dashboard/admin/verifikasi", label: "Verifikasi", short: "Verif", icon: ShieldCheck },
  { href: "/dashboard/admin/rekap", label: "Rekap & Tunggakan", short: "Rekap", icon: ClipboardList },
  { href: "/dashboard/admin/dompet", label: "Dompet", short: "Dompet", icon: BriefcaseBusiness },
  { href: "/dashboard/admin/penarikan", label: "Riwayat Penarikan", short: "Penarikan", icon: ArrowUpRight },
  { href: "/dashboard/admin/pengaturan", label: "Pengaturan", short: "Setting", icon: Settings },
] as const;

export const MEMBER_NAV = [
  { href: "/dashboard", label: "Dashboard", short: "Beranda", icon: LayoutDashboard },
  { href: "/dashboard/bayar", label: "Bayar Kas", short: "Bayar", icon: QrCode },
  { href: "/dashboard/admin/rekap", label: "Rekap & Tunggakan", short: "Rekap", icon: ClipboardList },
  { href: "/dashboard/admin/dompet", label: "Dompet", short: "Dompet", icon: BriefcaseBusiness },
  { href: "/dashboard/admin/penarikan", label: "Riwayat Penarikan", short: "Penarikan", icon: ArrowUpRight },
] as const;

// Bottom nav mobile member (5 slot, tengah menonjol)
export const MEMBER_BOTTOM_NAV = [
  { href: "/dashboard", label: "Beranda", icon: LayoutDashboard },
  { href: "/dashboard/admin/rekap", label: "Rekap", icon: ClipboardList },
  { href: "/dashboard/bayar", label: "Bayar", icon: QrCode, center: true as const },
  { href: "/dashboard/admin/dompet", label: "Dompet", icon: Wallet },
  { href: "/dashboard/admin/penarikan", label: "Penarikan", icon: ArrowUpRight },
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
