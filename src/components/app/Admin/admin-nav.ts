import {
  ArrowLeftRight,
  LayoutDashboard,
  MessageCircle,
  QrCode,
  ReceiptText,
  ShieldCheck,
  Users,
} from "lucide-react";

export const ADMIN_NAV = [
  { href: "/dashboard/admin", label: "Overview", short: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/admin/verifikasi", label: "Verifikasi", short: "Verif", icon: ShieldCheck },
  { href: "/dashboard/admin/transaksi", label: "Transaksi", short: "Tx", icon: ArrowLeftRight },
  { href: "/dashboard/admin/anggota", label: "Kelola Anggota", short: "Anggota", icon: Users },
  { href: "/dashboard/admin/tagihan", label: "Kelola Tagihan", short: "Tagihan", icon: ReceiptText },
  { href: "/dashboard/admin/qris", label: "Kelola QRIS", short: "QRIS", icon: QrCode },
  { href: "/dashboard/admin/whatsapp", label: "Kelola WhatsApp", short: "WhatsApp", icon: MessageCircle },
] as const;

export type AdminNotifications = {
  hasPendingVerif: boolean;
  hasPendingUsers: boolean;
};

export function hasNotification(href: string, n: AdminNotifications) {
  if (href === "/dashboard/admin/verifikasi") return n.hasPendingVerif;
  if (href === "/dashboard/admin/anggota") return n.hasPendingUsers;
  return false;
}
