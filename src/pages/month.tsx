import { PageHeader } from "@/components/page-header";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** Placeholder until phase 4. */
export function MonthPage() {
  return (
    <>
      <PageHeader title="Month" />
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle>Coming in phase 4</CardTitle>
          <CardDescription>Income, spending and asset values for one month.</CardDescription>
        </CardHeader>
      </Card>
    </>
  );
}
