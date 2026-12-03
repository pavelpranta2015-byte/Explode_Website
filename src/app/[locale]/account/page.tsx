import { redirect } from "next/navigation";
import { isValidLocale } from "@/lib/i18n";

interface AccountPageProps {
  params: Promise<{ locale: string }>;
}

export default async function AccountPage({ params }: AccountPageProps) {
  const { locale: rawLocale } = await params;
  const locale = isValidLocale(rawLocale) ? rawLocale : "en";
  redirect(`/${locale}/track-order`);
}
