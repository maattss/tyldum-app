import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  angleAt,
  distance,
  extendLine,
  isTooSmall,
  type Point,
  type Shape,
  type Tool,
} from "../video/geometry";

/** Bright on grass, sky and a dark shirt alike, with a dark edge under it. */
const INK = "#fde047";
const EDGE = "rgba(0, 0, 0, 0.55)";

type Draft = { shape: Shape; armsDone: boolean };

/**
 * Lines, angles, circles, a head box and a plane line over a video, in the video's own
 * pixels. With a tool chosen, a drag draws: a line from end to end, a circle from its
 * centre out, a box from corner to corner. An angle takes two drags from its vertex, one
 * per arm. Without a tool (or `onAdd`) it only shows what is drawn and lets touches through.
 */
export function DrawingLayer({
  width,
  height,
  shapes,
  tool = null,
  onAdd,
}: {
  width: number;
  height: number;
  shapes: Shape[];
  tool?: Tool | null;
  onAdd?: (shape: Shape) => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [kept, setDraft] = useState<Draft | null>(null);
  // A half-drawn angle is dropped when the tool changes.
  const draft = kept && kept.shape.kind === tool ? kept : null;
  // Video pixels per screen pixel, so labels and handles keep their size on screen.
  const [unit, setUnit] = useState(1);
  const drawing = tool !== null && onAdd !== undefined;

  useEffect(() => {
    const element = svg.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      const shown = entry?.contentRect.width ?? 0;
      if (shown > 0) {
        setUnit(width / shown);
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [width]);

  const toPoint = (event: PointerEvent): Point => {
    const box = svg.current!.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) / box.width) * width,
      y: ((event.clientY - box.top) / box.height) * height,
    };
  };

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (!drawing) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = toPoint(event);
    if (draft?.shape.kind === "angle" && draft.armsDone) {
      setDraft({ shape: { ...draft.shape, b: point }, armsDone: true });
      return;
    }
    const id = crypto.randomUUID();
    const shape: Shape =
      tool === "circle"
        ? { id, kind: "circle", center: point, radius: 0 }
        : tool === "angle"
          ? { id, kind: "angle", vertex: point, a: point, b: point }
          : { id, kind: tool, a: point, b: point };
    setDraft({ shape, armsDone: false });
  };

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!draft || !event.currentTarget.hasPointerCapture(event.pointerId)) {
      return;
    }
    const point = toPoint(event);
    const shape = draft.shape;
    const next: Shape =
      shape.kind === "circle"
        ? { ...shape, radius: distance(shape.center, point) }
        : shape.kind === "angle"
          ? draft.armsDone
            ? { ...shape, b: point }
            : { ...shape, a: point, b: point }
          : { ...shape, b: point };
    setDraft({ ...draft, shape: next });
  };

  const onPointerUp = () => {
    if (!draft) {
      return;
    }
    const minimum = width * 0.02;
    const shape = draft.shape;
    if (shape.kind === "angle" && !draft.armsDone) {
      // The first arm is down; the next drag draws the second.
      setDraft(distance(shape.vertex, shape.a) < minimum ? null : { shape, armsDone: true });
      return;
    }
    setDraft(null);
    if (!isTooSmall(shape, minimum)) {
      onAdd?.(shape);
    }
  };

  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${width} ${height}`}
      className={cn(
        "absolute inset-0 size-full",
        drawing ? "cursor-crosshair touch-none" : "pointer-events-none",
      )}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => setDraft(null)}
    >
      {shapes.map((shape) => (
        <ShapeView key={shape.id} shape={shape} width={width} height={height} unit={unit} />
      ))}
      {draft && <ShapeView shape={draft.shape} width={width} height={height} unit={unit} draft />}
    </svg>
  );
}

function ShapeView({
  shape,
  width,
  height,
  unit,
  draft = false,
}: {
  shape: Shape;
  width: number;
  height: number;
  unit: number;
  draft?: boolean;
}) {
  const stroke = (element: (props: { stroke: string; strokeWidth: number }) => ReactNode) => (
    <>
      {element({ stroke: EDGE, strokeWidth: 4.5 })}
      {element({ stroke: INK, strokeWidth: 2.5 })}
    </>
  );
  const common = {
    fill: "none",
    vectorEffect: "non-scaling-stroke" as const,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  const handle = (point: Point) => (
    <circle cx={point.x} cy={point.y} r={3.5 * unit} fill={INK} stroke={EDGE} strokeWidth={unit} />
  );
  const label = (point: Point, text: string) => (
    <text
      x={point.x + 10 * unit}
      y={point.y - 10 * unit}
      fontSize={15 * unit}
      fontWeight={700}
      fill={INK}
      stroke={EDGE}
      strokeWidth={3 * unit}
      paintOrder="stroke"
      style={{ fontVariantNumeric: "tabular-nums" }}
    >
      {text}
    </text>
  );

  switch (shape.kind) {
    case "line":
      return (
        <g opacity={draft ? 0.8 : 1}>
          {stroke((props) => (
            <line
              x1={shape.a.x}
              y1={shape.a.y}
              x2={shape.b.x}
              y2={shape.b.y}
              {...common}
              {...props}
            />
          ))}
          {handle(shape.a)}
          {handle(shape.b)}
        </g>
      );
    case "plane": {
      const ends = extendLine(shape.a, shape.b, width, height);
      return (
        <g opacity={draft ? 0.8 : 1}>
          {ends &&
            stroke((props) => (
              <line
                x1={ends[0].x}
                y1={ends[0].y}
                x2={ends[1].x}
                y2={ends[1].y}
                strokeDasharray="10 6"
                {...common}
                {...props}
              />
            ))}
          {handle(shape.a)}
          {handle(shape.b)}
        </g>
      );
    }
    case "angle": {
      const points = `${shape.a.x},${shape.a.y} ${shape.vertex.x},${shape.vertex.y} ${shape.b.x},${shape.b.y}`;
      const showsAngle = distance(shape.vertex, shape.b) > 0;
      return (
        <g opacity={draft ? 0.8 : 1}>
          {stroke((props) => (
            <polyline points={points} {...common} {...props} />
          ))}
          {handle(shape.a)}
          {handle(shape.vertex)}
          {showsAngle && handle(shape.b)}
          {showsAngle && label(shape.vertex, `${angleAt(shape.a, shape.vertex, shape.b)}°`)}
        </g>
      );
    }
    case "circle":
      return (
        <g opacity={draft ? 0.8 : 1}>
          {stroke((props) => (
            <circle
              cx={shape.center.x}
              cy={shape.center.y}
              r={shape.radius}
              {...common}
              {...props}
            />
          ))}
        </g>
      );
    case "box":
      return (
        <g opacity={draft ? 0.8 : 1}>
          {stroke((props) => (
            <rect
              x={Math.min(shape.a.x, shape.b.x)}
              y={Math.min(shape.a.y, shape.b.y)}
              width={Math.abs(shape.b.x - shape.a.x)}
              height={Math.abs(shape.b.y - shape.a.y)}
              rx={4 * unit}
              {...common}
              {...props}
            />
          ))}
        </g>
      );
  }
}
