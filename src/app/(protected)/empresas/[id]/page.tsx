"use client";

import { useParams } from "next/navigation";
import { CompanyDetailView } from "@/components/companies/CompanyDetailView";

export default function EmpresaDetailPage() {
  const params = useParams<{ id: string }>();
  const companyId = typeof params?.id === "string" ? params.id : "";

  return <CompanyDetailView companyId={companyId} />;
}
