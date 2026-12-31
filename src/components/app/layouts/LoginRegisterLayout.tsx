import * as React from "react";

import { AuthPanel } from "@/components/app/AuthPanel";

export default function LoginRegisterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthPanel title="SIM Kas Kelas" subtitle="Sistem Informasi Manajemen Kas Kelas">
      {children}
    </AuthPanel>
  );
}
