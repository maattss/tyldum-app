import { ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { AssetIcon } from "@/modules/budget/components/asset-icon";
import { AssetTypeSelect } from "@/modules/budget/components/asset-type-select";
import { PageHeader } from "@/components/page-header";
import { Sparkline } from "@/modules/budget/components/sparkline";
import { StatGrid, StatTile } from "@/modules/budget/components/stat-tile";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useAssets,
  useCreateAsset,
  useDeleteAsset,
  useUpdateAsset,
} from "@/modules/budget/queries";
import { assetType } from "@/modules/budget/domain/asset-type";
import { assetTypeLine } from "@/modules/budget/messages";
import { recordedSince } from "@/modules/budget/domain/history";
import {
  isPartlyOwned,
  type Portfolio,
  type PortfolioAsset,
  shareBp,
  sharePercent,
} from "@/modules/budget/domain/portfolio";
import { addMonths, currentYearMonth } from "@/modules/budget/domain/year-month";
import { type AssetDraft, type AssetErrors, readAsset } from "@/modules/budget/forms/asset";
import { budgetMessages, localizeError } from "@/modules/budget/messages";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { useAmounts } from "../amounts";
import { AmountsToggle } from "../components/amounts-toggle";

/** How many months of recorded values each row's sparkline covers. */
const SPARKLINE_MONTHS = 12;

const en = {
  title: "Assets & liabilities",
  intro: "What you own and what you owe. Values are entered per month.",
  loadFailed: "Could not load your assets. Try reloading.",
  latestValue: "latest recorded value",
  latestValueSomeEstimated: "latest recorded value, some estimated",
  assetsMinusLiabilities: "assets minus liabilities",
  nothingOwned: "Nothing owned recorded yet.",
  nothingOwed: "Nothing owed recorded yet.",
  setUpEstimate: "Set up automatic estimate →",
  noValues: "no values",
  months: (count: number) => `${count} ${count === 1 ? "month" : "months"}`,
  estimatedSuffix: " · estimated",
  name: "Name",
  type: "Type",
  share: "Your share",
  shareOf: (share: string, whole: string) => `${share} % of ${whole}`,
  added: (name: string) => `Added ${name}`,
  addFailed: "Could not add it. Try again.",
  addSomething: "Add something",
  add: "Add",
  editNamed: (name: string) => `Edit ${name}`,
  edit: "Edit",
  editHint:
    "Values are recorded for the whole asset; net worth counts your share. Changing any of this keeps every value already recorded.",
  deleteNamed: (name: string) => `Delete ${name}`,
  deleteTitle: (name: string) => `Delete ${name}?`,
  deleteBody: (count: number) =>
    `This also deletes all ${count} recorded ${count === 1 ? "value" : "values"}. It cannot be undone.`,
  deleted: (name: string) => `Deleted ${name}`,
  deleteFailed: "Could not delete it. Try again.",
  delete: "Delete",
};

const no: typeof en = {
  title: "Eiendeler og gjeld",
  intro: "Hva du eier og hva du skylder. Verdier registreres per måned.",
  loadFailed: "Kunne ikke hente eiendelene dine. Prøv å laste inn siden på nytt.",
  latestValue: "siste registrerte verdi",
  latestValueSomeEstimated: "siste registrerte verdi, noen estimert",
  assetsMinusLiabilities: "eiendeler minus gjeld",
  nothingOwned: "Ingen eiendeler registrert ennå.",
  nothingOwed: "Ingen gjeld registrert ennå.",
  setUpEstimate: "Sett opp automatisk estimat →",
  noValues: "ingen verdier",
  months: (count: number) => `${count} ${count === 1 ? "måned" : "måneder"}`,
  estimatedSuffix: " · estimert",
  name: "Navn",
  type: "Type",
  share: "Din andel",
  shareOf: (share: string, whole: string) => `${share} % av ${whole}`,
  added: (name: string) => `La til ${name}`,
  addFailed: "Kunne ikke legge den til. Prøv igjen.",
  addSomething: "Legg til noe",
  add: "Legg til",
  editNamed: (name: string) => `Rediger ${name}`,
  edit: "Rediger",
  editHint:
    "Verdier registreres for hele eiendelen; formuen teller din andel. Endringer her beholder alle verdiene som allerede er registrert.",
  deleteNamed: (name: string) => `Slett ${name}`,
  deleteTitle: (name: string) => `Slette ${name}?`,
  deleteBody: (count: number) =>
    `Dette sletter også ${count === 1 ? "den ene registrerte verdien" : `alle ${count} registrerte verdier`}. Det kan ikke angres.`,
  deleted: (name: string) => `Slettet ${name}`,
  deleteFailed: "Kunne ikke slette den. Prøv igjen.",
  delete: "Slett",
};

const messages = { en, no };

export function AssetsPage() {
  const assets = useAssets();
  const t = useMessages(messages);

  return (
    <div className="max-w-5xl">
      <PageHeader title={t.title} subtitle={t.intro}>
        <AmountsToggle />
        <AddAssetDialog />
      </PageHeader>

      {assets.isPending ? (
        <Skeleton className="h-64" />
      ) : assets.isError ? (
        <p className="text-destructive text-sm">{t.loadFailed}</p>
      ) : (
        <AssetsOverview portfolio={assets.data.portfolio} />
      )}
    </div>
  );
}

function AssetsOverview({ portfolio }: { portfolio: Portfolio }) {
  const { kr } = useAmounts();
  const now = currentYearMonth();
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);
  const caption = (group: PortfolioAsset[]) =>
    portfolio.includesEstimates(group, now) ? t.latestValueSomeEstimated : t.latestValue;
  const sparklineFrom = addMonths(now, -(SPARKLINE_MONTHS - 1));

  return (
    <>
      <StatGrid>
        {/* Current values carry the last recorded one forward, so an asset valued months
            ago still counts. Reading only this month once understated net worth. */}
        <StatTile
          label={common.assets}
          ore={portfolio.ownedTotal(now)}
          caption={caption(portfolio.owned())}
        />
        <StatTile
          label={common.liabilities}
          ore={portfolio.owedTotal(now)}
          caption={caption(portfolio.owed())}
        />
        <StatTile
          label={common.netWorth}
          ore={portfolio.netWorth(now)}
          caption={t.assetsMinusLiabilities}
        />
      </StatGrid>

      <div className="mt-8 space-y-8">
        {[
          { heading: common.assets, group: portfolio.owned(), empty: t.nothingOwned },
          { heading: common.liabilities, group: portfolio.owed(), empty: t.nothingOwed },
        ].map(({ heading, group, empty }) => (
          <section key={heading}>
            <h2 className="mb-3 section-title">{heading}</h2>
            {group.length === 0 ? (
              <p className="text-muted-foreground text-sm">{empty}</p>
            ) : (
              <div className="bg-card divide-y overflow-hidden rounded-card">
                {group.map((asset) => {
                  // The estimate settings live on the asset's page; point the way there.
                  const needsEstimate =
                    (asset.type === "car" || asset.type === "property") && !asset.estimator;

                  return (
                    // The whole row opens the asset, where it is also edited and deleted:
                    // a name-sized link and two faint icons were too small to hit.
                    <Link
                      key={asset.id}
                      to={`/budget/assets/${asset.id}${needsEstimate ? "#estimate" : ""}`}
                      className="tap hover:bg-muted/50 group flex min-h-16 items-center gap-3 p-4"
                    >
                      <AssetIcon type={asset.type} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{asset.name}</div>
                        <div className="text-muted-foreground truncate text-sm">
                          {isPartlyOwned(asset)
                            ? t.shareOf(
                                sharePercent(shareBp(asset)),
                                kr(portfolio.valuationOf(asset, now).ore),
                              )
                            : assetTypeLine(asset, locale)}
                        </div>
                        {needsEstimate && (
                          <div className="text-highlight text-sm">{t.setUpEstimate}</div>
                        )}
                      </div>
                      <div className="hidden sm:block">
                        <Sparkline
                          values={recordedSince(asset.values, sparklineFrom).map(
                            (value) => value.ore,
                          )}
                          color={`var(--viz-${assetType(asset.type).seriesSlot})`}
                        />
                      </div>
                      {/* shrink-0, or the amount is squeezed and spills over the name instead
                          of the name truncating. */}
                      <div className="shrink-0 text-right">
                        <div className="font-medium tabular-nums">
                          {kr(portfolio.shareOf(asset, now).ore)}
                        </div>
                        <div className="text-muted-foreground text-sm">
                          {asset.values.length === 0 ? t.noValues : t.months(asset.values.length)}
                          {portfolio.valuationOf(asset, now).source === "estimated" &&
                            t.estimatedSuffix}
                        </div>
                      </div>
                      <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  );
}

function AssetFields({
  draft,
  onChange,
  errors,
  idPrefix,
}: {
  draft: AssetDraft;
  onChange: (draft: AssetDraft) => void;
  errors: AssetErrors;
  idPrefix: string;
}) {
  const { locale } = useLocale();
  const t = useMessages(messages);

  return (
    <>
      <div className="min-w-48 flex-1 space-y-2">
        <Label htmlFor={`${idPrefix}-name`}>{t.name}</Label>
        <Input
          id={`${idPrefix}-name`}
          value={draft.name}
          onChange={(event) => onChange({ ...draft, name: event.target.value })}
          aria-invalid={errors.name !== undefined}
          autoComplete="off"
        />
        {errors.name && (
          <p className="text-destructive text-sm">{localizeError(errors.name, locale)}</p>
        )}
      </div>
      <div className="w-full space-y-2 sm:w-56">
        <Label htmlFor={`${idPrefix}-type`}>{t.type}</Label>
        <AssetTypeSelect
          id={`${idPrefix}-type`}
          value={draft.type}
          onValueChange={(type) => onChange({ ...draft, type })}
          invalid={errors.type !== undefined}
        />
        {errors.type && (
          <p className="text-destructive text-sm">{localizeError(errors.type, locale)}</p>
        )}
      </div>
      <div className="w-28 space-y-2">
        <Label htmlFor={`${idPrefix}-share`}>{t.share}</Label>
        <div className="relative">
          <Input
            id={`${idPrefix}-share`}
            inputMode="decimal"
            className="pr-8 text-right tabular-nums"
            placeholder="100"
            value={draft.share ?? ""}
            onChange={(event) => onChange({ ...draft, share: event.target.value })}
            aria-invalid={errors.share !== undefined}
            autoComplete="off"
          />
          <span className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm">
            %
          </span>
        </div>
        {errors.share && (
          <p className="text-destructive text-sm">{localizeError(errors.share, locale)}</p>
        )}
      </div>
    </>
  );
}

/** The page's add, as on every page: the main button at the top right, opening a dialog. */
function AddAssetDialog() {
  const empty: AssetDraft = { name: "", type: "", share: "" };
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<AssetDraft>(empty);
  const [errors, setErrors] = useState<AssetErrors>({});
  const create = useCreateAsset();
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = readAsset(draft);

    if (!result.ok) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    create.mutate(result.input, {
      onSuccess: () => {
        toast.success(t.added(result.input.name));
        setOpen(false);
      },
      onError: () => toast.error(t.addFailed),
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // A fresh form each time, not an abandoned one.
        if (next) {
          setDraft(empty);
          setErrors({});
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus />
          {t.add}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} noValidate className="space-y-6">
          <DialogHeader>
            <DialogTitle>{t.addSomething}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <AssetFields draft={draft} onChange={setDraft} errors={errors} idPrefix="new-asset" />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{common.cancel}</Button>
            </DialogClose>
            <Button type="submit" pending={create.isPending}>
              {t.add}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function draftOf(asset: PortfolioAsset): AssetDraft {
  return { name: asset.name, type: asset.type, share: sharePercent(shareBp(asset)) };
}

export function EditAssetDialog({ asset }: { asset: PortfolioAsset }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<AssetDraft>(() => draftOf(asset));
  const [errors, setErrors] = useState<AssetErrors>({});
  const update = useUpdateAsset();
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = readAsset(draft);

    if (!result.ok) {
      setErrors(result.errors);
      return;
    }

    update.mutate(
      { id: asset.id, input: result.input },
      {
        onSuccess: () => {
          toast.success(common.savedToast);
          setOpen(false);
        },
        onError: () => toast.error(common.saveFailed),
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Start from the current values each time, not from an abandoned edit.
        if (next) {
          setDraft(draftOf(asset));
          setErrors({});
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t.editNamed(asset.name)}>
          <Pencil />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} noValidate className="space-y-6">
          <DialogHeader>
            <DialogTitle>{t.edit}</DialogTitle>
            <DialogDescription>{t.editHint}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <AssetFields
              draft={draft}
              onChange={setDraft}
              errors={errors}
              idPrefix={`edit-${asset.id}`}
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{common.cancel}</Button>
            </DialogClose>
            <Button type="submit" pending={update.isPending}>
              {common.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteAssetButton({ asset }: { asset: PortfolioAsset }) {
  const remove = useDeleteAsset();
  const navigate = useNavigate();
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t.deleteNamed(asset.name)}>
          <Trash2 />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.deleteTitle(asset.name)}</AlertDialogTitle>
          <AlertDialogDescription>{t.deleteBody(asset.values.length)}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{common.cancel}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() =>
              remove.mutate(asset.id, {
                onSuccess: () => {
                  toast.success(t.deleted(asset.name));
                  // Deleted from its own page, which no longer exists.
                  void navigate("/budget/assets", { replace: true });
                },
                onError: () => toast.error(t.deleteFailed),
              })
            }
          >
            {t.delete}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
