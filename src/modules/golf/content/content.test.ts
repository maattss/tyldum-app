import { describe, expect, test } from "vite-plus/test";
import { FAULT_IDS } from "../domain/kinds.js";
import { DRILLS, drillById } from "./drills.js";
import { FAULTS, drillsForFault, faultIdsForDrill, faultsForDrill } from "./faults.js";
import { FOCUS_POINTS } from "./focus.js";
import { PRACTICE_TEMPLATES } from "./practice.js";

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

  test("every fault has drills of its own, gathered from its causes in order", () => {
    for (const fault of FAULTS) {
      expect(drillsForFault(fault.id).length, fault.id).toBeGreaterThanOrEqual(4);
    }

    expect(drillsForFault("shank")).toEqual([
      "two-ball-shank",
      "wall-drill",
      "feet-together",
      "tee-outside-toe",
      "headcover-outside",
    ]);
    expect(faultIdsForDrill("headcover-outside")).toEqual(["slice", "shank"]);
    expect(faultIdsForDrill("ladder-putting")).toEqual(["three_putt"]);
  });

  test("the slice has the most depth, and every fault at least two causes", () => {
    const slice = FAULTS.find((fault) => fault.id === "slice")!;

    expect(slice.causes.map((cause) => cause.id)).toEqual([
      "face-open-to-path",
      "over-the-top",
      "arms-only",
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

  test("every drill a focus point or practice block names exists", () => {
    const named = [
      ...FOCUS_POINTS.flatMap((point) => point.drills.map((id) => [point.id, id])),
      ...PRACTICE_TEMPLATES.flatMap((template) =>
        template.blocks.flatMap((block) => block.drills.map((id) => [template.id, id])),
      ),
    ];

    for (const [where, id] of named) {
      expect(drillById(id!), `${where} → ${id}`).toBeDefined();
    }

    for (const point of FOCUS_POINTS) {
      expect(point.drills.length, point.id).toBeGreaterThan(0);
    }
  });

  test("a practice session's blocks add up to its minutes, with and without the extras", () => {
    for (const template of PRACTICE_TEMPLATES) {
      const sum = (blocks: typeof template.blocks) =>
        blocks.reduce((total, block) => total + block.minutes, 0);

      expect(sum(template.blocks.filter((block) => !block.extra)), template.id).toBe(
        template.minutes.min,
      );
      expect(sum(template.blocks), template.id).toBe(template.minutes.max);
    }
  });

  test("the simulator says what to watch in both languages", () => {
    for (const template of PRACTICE_TEMPLATES.filter((t) => t.watch)) {
      expect(template.watch!.no.length, template.id).toBe(template.watch!.en.length);
    }

    expect(PRACTICE_TEMPLATES.find((t) => t.id === "simulator")?.watch).toBeDefined();
  });
});
