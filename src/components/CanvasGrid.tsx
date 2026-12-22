import { useViewport, useReactFlow, ControlButton } from "@xyflow/react";

// Double the pitch when zooming out so the grid stays crisp on dense graphs.
// Keep the radius in screen pixels and the origin in graph coordinates.
export function CanvasGrid() {
  const { x, y, zoom } = useViewport();
  let pitch = 17 * zoom;
  if (pitch <= 0) return null;
  while (pitch < 12.75) pitch *= 2;
  while (pitch > 25.5) pitch /= 2;
  return (
    <div
      className="canvas-grid"
      aria-hidden="true"
      style={{
        backgroundSize: `${pitch}px ${pitch}px`,
        backgroundPosition: `${(x % pitch) - pitch / 2}px ${(y % pitch) - pitch / 2}px`,
      }}
    />
  );
}

export function ZoomReadout() {
  const { zoom } = useViewport();
  const flow = useReactFlow();
  return (
    <ControlButton
      className="zoom-readout"
      title="Reset zoom to 100%"
      onClick={() => flow.zoomTo(1)}
    >
      {Math.round(zoom * 100)}%
    </ControlButton>
  );
}
