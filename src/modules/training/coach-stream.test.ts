import { describe, expect, it } from "vite-plus/test";
import { type CoachEvent, encodeCoachEvent, readCoachEvents } from "./coach-stream";

/** A body arriving in these pieces of bytes. */
function body(chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(chunk));
      controller.close();
    },
  });
}

async function all(stream: ReadableStream<Uint8Array>): Promise<CoachEvent[]> {
  const events: CoachEvent[] = [];

  for await (const event of readCoachEvents(stream)) {
    events.push(event);
  }

  return events;
}

describe("readCoachEvents", () => {
  const events: CoachEvent[] = [
    { type: "text", text: "Bytt til " },
    { type: "text", text: "Good Mornings, ølen på hylla." },
    { type: "done", messages: [], proposal: null },
  ];
  const bytes = new TextEncoder().encode(events.map(encodeCoachEvent).join(""));

  it("reads each line as it comes", async () => {
    expect(await all(body([bytes]))).toEqual(events);
  });

  it("joins lines and characters split between chunks", async () => {
    // One byte at a time splits every line, and "ø" (two bytes) in the middle.
    const pieces = Array.from(bytes, (byte) => new Uint8Array([byte]));

    expect(await all(body(pieces))).toEqual(events);
  });
});
