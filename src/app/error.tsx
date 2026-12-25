"use client";

import { Container } from "@/components/layout/container";
import { PageMessage } from "@/components/layout/page-message";

export default function ErrorPage() {
  return (
    <Container>
      <PageMessage title="ページを表示できませんでした" titleEn="Error" />
    </Container>
  );
}
