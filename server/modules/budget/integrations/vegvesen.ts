import { z } from "zod";

export type Vehicle = {
  registration: string;
  make: string | null;
  model: string | null;
  /** First registration anywhere, as YYYY-MM-DD; the closest thing to a model year. */
  firstRegistered: string | null;
  fuel: string | null;
};

export type VehicleLookup = (
  registration: string,
) => Promise<{ found: true; vehicle: Vehicle } | { found: false }>;

const ENDPOINT = "https://akfell-datautlevering.atlas.vegvesen.no/enkeltoppslag/kjoretoydata";

/**
 * Normalise a Norwegian registration as people write it ("ek 12 345") to the form the
 * register uses ("EK12345"), or null if it cannot be one: 2-7 letters and digits.
 */
export function normaliseRegistration(input: string): string | null {
  const compact = input.replace(/[\s-]/g, "").toUpperCase();

  return /^[A-ZÆØÅ0-9]{2,7}$/.test(compact) ? compact : null;
}

/**
 * A lookup against Statens vegvesen's open vehicle register, using the API key.
 *
 * Technical data only: the register's open API returns no owner information. The key is
 * limited to 50 000 calls a day, which a lookup per car added will never approach.
 */
export function vegvesenLookup(apiKey: string, fetchImpl: typeof fetch = fetch): VehicleLookup {
  return async (registration) => {
    const response = await fetchImpl(
      `${ENDPOINT}?kjennemerke=${encodeURIComponent(registration)}`,
      {
        headers: { "SVV-Authorization": `Apikey ${apiKey}`, accept: "application/json" },
        // Someone is waiting for the answer on the asset page.
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!response.ok) {
      throw new Error(`Statens vegvesen answered ${response.status}`);
    }

    const vehicle = parseVehicle(registration, await response.json());

    return vehicle === null ? { found: false } : { found: true, vehicle };
  };
}

const code = z.object({ kodeNavn: z.string().optional(), kodeVerdi: z.string().optional() });

/**
 * Only the fields the app shows, each optional: the register's records vary by vehicle age
 * and type, and a missing field should leave a blank, not fail the lookup.
 */
const response = z.object({
  kjoretoydataListe: z
    .array(
      z.object({
        forstegangsregistrering: z
          .object({ registrertForstegangNorgeDato: z.string().optional() })
          .optional(),
        godkjenning: z
          .object({
            forstegangsGodkjenning: z
              .object({ forstegangRegistrertDato: z.string().optional() })
              .optional(),
            tekniskGodkjenning: z
              .object({
                tekniskeData: z
                  .object({
                    generelt: z
                      .object({
                        merke: z.array(z.object({ merke: z.string().optional() })).optional(),
                        handelsbetegnelse: z.array(z.string()).optional(),
                      })
                      .optional(),
                    miljodata: z
                      .object({
                        miljoOgdrivstoffGruppe: z
                          .array(z.object({ drivstoffKodeMiljodata: code.optional() }))
                          .optional(),
                      })
                      .optional(),
                  })
                  .optional(),
              })
              .optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

/** The vehicle in a register response, or null if the register has no such vehicle. */
export function parseVehicle(registration: string, body: unknown): Vehicle | null {
  const [record] = response.parse(body).kjoretoydataListe ?? [];

  if (record === undefined) {
    return null;
  }

  const technical = record.godkjenning?.tekniskGodkjenning?.tekniskeData;
  const fuel = technical?.miljodata?.miljoOgdrivstoffGruppe?.[0]?.drivstoffKodeMiljodata;

  return {
    registration,
    make: technical?.generelt?.merke?.[0]?.merke ?? null,
    model: technical?.generelt?.handelsbetegnelse?.[0] ?? null,
    firstRegistered:
      record.godkjenning?.forstegangsGodkjenning?.forstegangRegistrertDato ??
      record.forstegangsregistrering?.registrertForstegangNorgeDato ??
      null,
    fuel: fuel?.kodeNavn ?? fuel?.kodeVerdi ?? null,
  };
}
