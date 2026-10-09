import { Link } from "react-router";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/lib/i18n/context";

const en = {
  title: "Not found",
  body: "There is nothing at this address.",
  backHome: "Back to home",
};

const no: typeof en = {
  title: "Fant ikke siden",
  body: "Det finnes ingenting på denne adressen.",
  backHome: "Tilbake til forsiden",
};

export function NotFoundPage() {
  const t = useMessages({ en, no });

  return (
    <>
      <PageHeader title={t.title} />
      <p className="text-muted-foreground mb-4 text-sm">{t.body}</p>
      <Button asChild variant="outline">
        <Link to="/">{t.backHome}</Link>
      </Button>
    </>
  );
}
