import { describe, expect, test } from "vite-plus/test";
import { normaliseRegistration, parseVehicle, vegvesenLookup } from "./vegvesen.js";

/** Shaped after the register's OpenAPI schema, trimmed to the fields the app reads. */
const record = {
  kjoretoydataListe: [
    {
      forstegangsregistrering: { registrertForstegangNorgeDato: "2020-03-14" },
      godkjenning: {
        forstegangsGodkjenning: { forstegangRegistrertDato: "2019-11-02" },
        tekniskGodkjenning: {
          tekniskeData: {
            generelt: { merke: [{ merke: "TESLA" }], handelsbetegnelse: ["MODEL 3"] },
            miljodata: {
              miljoOgdrivstoffGruppe: [
                { drivstoffKodeMiljodata: { kodeNavn: "Elektrisk", kodeVerdi: "5" } },
              ],
            },
          },
        },
      },
    },
  ],
};

describe("normaliseRegistration", () => {
  test("accepts registrations as people write them", () => {
    expect(normaliseRegistration("ek 12 345")).toBe("EK12345");
    expect(normaliseRegistration("EL-12345")).toBe("EL12345");
    // Personalised plates can be short.
    expect(normaliseRegistration("ola")).toBe("OLA");
  });

  test("refuses what cannot be a registration", () => {
    expect(normaliseRegistration("")).toBeNull();
    expect(normaliseRegistration("X")).toBeNull();
    expect(normaliseRegistration("TOOLONG12")).toBeNull();
    expect(normaliseRegistration("EK1234?")).toBeNull();
  });
});

describe("parseVehicle", () => {
  test("reads make, model, first registration and fuel", () => {
    expect(parseVehicle("EK12345", record)).toEqual({
      registration: "EK12345",
      make: "TESLA",
      model: "MODEL 3",
      // First registration anywhere, which for an import predates the Norwegian one.
      firstRegistered: "2019-11-02",
      fuel: "Elektrisk",
    });
  });

  test("leaves blanks for fields the register does not have", () => {
    expect(parseVehicle("AB123", { kjoretoydataListe: [{}] })).toEqual({
      registration: "AB123",
      make: null,
      model: null,
      firstRegistered: null,
      fuel: null,
    });
  });

  test("returns null when the register has no such vehicle", () => {
    expect(parseVehicle("ZZ99999", { kjoretoydataListe: [] })).toBeNull();
  });
});

describe("vegvesenLookup", () => {
  test("sends the key in the SVV-Authorization header", async () => {
    let sent: Headers | undefined;
    const lookup = vegvesenLookup("secret-key", (async (_url: string, init: RequestInit) => {
      sent = new Headers(init.headers);
      return Response.json(record);
    }) as unknown as typeof fetch);

    const result = await lookup("EK12345");

    expect(sent?.get("SVV-Authorization")).toBe("Apikey secret-key");
    expect(result).toMatchObject({ found: true, vehicle: { make: "TESLA" } });
  });

  test("reports an error from the register instead of claiming the car does not exist", async () => {
    const lookup = vegvesenLookup(
      "key",
      (async () => new Response("quota", { status: 429 })) as unknown as typeof fetch,
    );

    await expect(lookup("EK12345")).rejects.toThrow("429");
  });
});
