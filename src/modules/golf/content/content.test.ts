import { describe, expect, test } from "vite-plus/test";
import { FAULT_IDS } from "../domain/kinds.js";
import { DRILLS, drillById } from "./drills.js";
import { FAULTS, faultsForDrill } from "./faults.js";

/** The content is typed data, so these checks stand in for an editor's read-through. */
describe("golf content", () => {
  test("every fault in the vocabulary has a page, in order", () => {
    expect(FAULTS.map((fault) => fault.id)).toEqual([...FAULT_IDS]);
  });

  test("drill and cause ids are unique", () => {
    const drillIds = DRILLS.map((drill) => drill.id);
    const causeIds = FAULTS.flatMap((fault) => fault.causes.map((cause) => cause.id));

    expect(new Set(drillIds).size).toBe(drillIds.length);
    expect(new Set(causeIds).size).toBe(causeIds.length);
  });

  test("every drill a cause recommends exists", () => {
    for (const fault of FAULTS) {
      for (const cause of fault.causes) {
        expect(cause.drills.length, cause.id).toBeGreaterThan(0);

        for (const id of cause.drills) {
          expect(drillById(id), `${cause.id} → ${id}`).toBeDefined();
        }
      }
    }
  });

  test("every full-swing and putting drill helps with some fault", () => {
    // Short game, bunker and mental drills are found through the library: the fault
    // finder's symptoms are full-swing strikes and three-putts.
    const linked = new Set(["setup", "driving", "irons", "putting"]);

    for (const drill of DRILLS.filter((d) => linked.has(d.category))) {
      expect(faultsForDrill(drill.id).length, drill.id).toBeGreaterThan(0);
    }
  });

  test("the slice has the most depth, and every fault at least two causes", () => {
    const slice = FAULTS.find((fault) => fault.id === "slice")!;

    expect(slice.causes.map((cause) => cause.id)).toEqual([
      "face-open-to-path",
      "over-the-top",
      "weak-grip",
      "open-alignment",
      "ball-too-far-forward",
    ]);

    for (const fault of FAULTS) {
      expect(fault.causes.length, fault.id).toBeGreaterThanOrEqual(2);
    }
  });

  test("both languages say the same number of things", () => {
    for (const drill of DRILLS) {
      expect(drill.steps.no.length, drill.id).toBe(drill.steps.en.length);
      expect(drill.watchFor.no.length, drill.id).toBe(drill.watchFor.en.length);
      expect(drill.equipment.no.length, drill.id).toBe(drill.equipment.en.length);
      expect(drill.steps.en.length, drill.id).toBeGreaterThanOrEqual(3);
    }

    for (const cause of FAULTS.flatMap((fault) => fault.causes)) {
      expect(cause.signs.no.length, cause.id).toBe(cause.signs.en.length);
    }
  });

  test("no text is left empty in either language", () => {
    const texts = [
      ...DRILLS.flatMap((d) => [d.name, d.goal]),
      ...FAULTS.flatMap((f) => [
        f.name,
        f.symptom,
        f.basics,
        ...f.causes.flatMap((c) => [c.name, c.why, c.fix]),
      ]),
    ];

    for (const text of texts) {
      expect(text.en.trim()).not.toBe("");
      expect(text.no.trim()).not.toBe("");
    }
  });
});
