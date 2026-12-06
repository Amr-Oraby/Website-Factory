import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

interface HomePageProps {
  params: Promise<{ locale: string }>;
}

export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params;
  const t = await getTranslations("home");
  const tCommon = await getTranslations("common");
  const nextLocale = locale === "ar" ? "en" : "ar";

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
      <p className="max-w-xl text-base text-muted-foreground sm:text-lg">
        {t("subtitle")}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button size="lg">{t("cta")}</Button>
        <Button variant="outline" size="lg" asChild>
          <Link href="/" locale={nextLocale}>
            {tCommon("switchLanguage")}
          </Link>
        </Button>
      </div>
    </main>
  );
}
