import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HomeHeroSection } from "@/features/home/components/HomeHeroSection";
import { generateHomeMetadata } from "@/features/home/seo";
import { getAlternateLocale } from "@/features/home/utils";

interface HomePageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: HomePageProps): Promise<Metadata> {
  const { locale } = await params;
  return generateHomeMetadata(locale);
}

export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params;
  const t = await getTranslations("home");
  const tCommon = await getTranslations("common");

  return (
    <HomeHeroSection
      title={t("title")}
      subtitle={t("subtitle")}
      ctaLabel={t("cta")}
      switchLanguageLabel={tCommon("switchLanguage")}
      nextLocale={getAlternateLocale(locale)}
    />
  );
}
