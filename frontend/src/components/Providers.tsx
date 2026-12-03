
"use client";

import type { ReactNode } from "react";

import { AuthProvider } from "@/contexts/AuthContext";


// ==========================================
// 1. Provider Props
// ==========================================

interface ProvidersProps {
  children: ReactNode;
}


// ==========================================
// 2. Global Application Providers
// ==========================================

export default function Providers({
  children,
}: ProvidersProps) {
  return (
    <AuthProvider>
      {children}
    </AuthProvider>
  );
}
