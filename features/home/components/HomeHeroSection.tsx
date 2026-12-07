import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import type { HomeHeroSectionProps } from "../types";

export function HomeHeroSection({
  title,
  subtitle,
  ctaLabel,
  switchLanguageLabel,
  nextLocale,
}: HomeHeroSectionProps) {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      <p className="max-w-xl text-base text-muted-foreground sm:text-lg">
        {subtitle}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button size="lg">{ctaLabel}</Button>
        <Button variant="outline" size="lg" asChild>
          <Link href="/" locale={nextLocale}>
            {switchLanguageLabel}
          </Link>
        </Button>
      </div>
    </main>
  );
}
