import type { Metadata } from "next";
import { PageMessage } from "@/components/layout/page-message";

export const metadata: Metadata = { title: "ページが見つかりません" };

export default function NotFound() {
  return <PageMessage title="ページが見つかりません" titleEn="Not Found" />;
}
