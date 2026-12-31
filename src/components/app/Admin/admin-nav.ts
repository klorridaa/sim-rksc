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
  { href: "/admin", label: "Overview", short: "Overview", icon: LayoutDashboard },
  { href: "/admin/verifikasi", label: "Verifikasi", short: "Verif", icon: ShieldCheck },
  { href: "/admin/transaksi", label: "Transaksi", short: "Tx", icon: ArrowLeftRight },
  { href: "/admin/anggota", label: "Kelola Anggota", short: "Anggota", icon: Users },
  { href: "/admin/tagihan", label: "Kelola Tagihan", short: "Tagihan", icon: ReceiptText },
  { href: "/admin/qris", label: "Kelola QRIS", short: "QRIS", icon: QrCode },
  { href: "/admin/whatsapp", label: "Kelola WhatsApp", short: "WhatsApp", icon: MessageCircle },
] as const;

export type AdminNotifications = {
  hasPendingVerif: boolean;
  hasPendingUsers: boolean;
};

export function hasNotification(href: string, n: AdminNotifications) {
  if (href === "/admin/verifikasi") return n.hasPendingVerif;
  if (href === "/admin/anggota") return n.hasPendingUsers;
  return false;
}
