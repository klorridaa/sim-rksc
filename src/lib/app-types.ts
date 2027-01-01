export type Role = "member" | "admin";
export type AuthStatus = "pending" | "active" | "rejected";
export type BillStatus = "belum_bayar" | "menunggu_verifikasi" | "lunas" | "ditolak";

export type Member = {
  id: string;
  role: "member";
  email: string;
  namaLengkap: string;
  statusAdmin: AuthStatus;
  nomorWa?: string;
  nominalOverride?: number;
  mustChangePassword?: boolean;
};

export type Bill = {
  id: string;
  memberId: string;
  periode: { label: string; startISO?: string; endISO?: string };
  namaPeriode: string;
  nominal: number;
  status: BillStatus;
  kodeKonfirmasi?: string;
  waktuKlaimISO?: string;
  // admin join fields
  namaLengkap?: string;
  email?: string;
};

export type WaNumber = {
  id: string;
  nomor: string;
  label: string;
  isActive: boolean;
};

export type PeriodSetting = {
  id: string;
  periodeTagihan: "mingguan" | "bulanan";
  nominalDefault: number;
};

export type Settings = {
  period: PeriodSetting;
  waNumbers: WaNumber[];
  periodeAktif: string;
};

export type Transaction = {
  id: string;
  tipe: "masuk" | "keluar";
  kategori: string;
  nominal: number;
  tanggalISO: string;
  keterangan: string;
};

export type PublicMember = {
  id: string;
  email: string;
  namaLengkap: string;
  statusBayar: BillStatus;
  mingguan?: Array<{ periodeCode: string; status: BillStatus; nominal: number }>;
};

export type Summary = {
  saldo: number;
  totalMasuk: number;
  totalKeluar: number;
  periodeAktif: string;
  pendingVerifikasi: number;
  totalAnggota: number;
};
