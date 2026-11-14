import { PageHeader } from "@/components/page-header";
import { useMessages } from "@/lib/i18n/context";
import { Bag } from "../components/bag";

const en = {
  title: "The bag",
  subtitle: "Every club's carry, the gaps between them and the wedges' short swings.",
};

const no: typeof en = {
  title: "Bagen",
  subtitle: "Carry for hver kølle, hullene mellom dem og wedgenes korte svinger.",
};

const messages = { en, no };

export function BagPage() {
  const t = useMessages(messages);

  return (
    <div className="max-w-xl">
      <PageHeader title={t.title} subtitle={t.subtitle} />
      <Bag />
    </div>
  );
}
