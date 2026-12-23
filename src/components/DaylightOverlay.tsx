import { useEffect, useState } from "react";
import { ImageOverlay, Pane } from "react-leaflet";
import type { LatLngBoundsExpression } from "leaflet";

import {
  getSolarPosition,
  getSolarAltitude,
  getNightOpacity,
} from "../services/solarPosition";

const WIDTH = 720;
const HEIGHT = 360;

const WORLD_BOUNDS: LatLngBoundsExpression = [
  [-90, -180],
  [90, 180],
];

function createDaylightImage(date: Date): string | null {
  const canvas = document.createElement("canvas");

  canvas.width = WIDTH;
  canvas.height = HEIGHT;

  const context = canvas.getContext("2d");

  if (!context) return null;

  const image = context.createImageData(WIDTH, HEIGHT);
  const sun = getSolarPosition(date);

  for (let y = 0; y < HEIGHT; y++) {
    const latitude = 90 - ((y + 0.5) / HEIGHT) * 180;

    for (let x = 0; x < WIDTH; x++) {
      const longitude = -180 + ((x + 0.5) / WIDTH) * 360;

      const altitude = getSolarAltitude(latitude, longitude, sun);

      const opacity = getNightOpacity(altitude);
      const index = (y * WIDTH + x) * 4;

      image.data[index] = 32;
      image.data[index + 1] = 45;
      image.data[index + 2] = 55;
      image.data[index + 3] = Math.round(opacity * 255);
    }
  }

  context.putImageData(image, 0, 0);

  return canvas.toDataURL("image/png");
}

export default function DaylightOverlay({ enabled }: { enabled: boolean }) {
  const [image, setImage] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const update = () => {
      setImage(createDaylightImage(new Date()));
    };

    update();

    const timer = window.setInterval(update, 60000);

    return () => window.clearInterval(timer);
  }, [enabled]);

  return (
    <Pane
      name="radio-daylight"
      style={{
        zIndex: 410,
        pointerEvents: "none",
      }}
    >
      {enabled && image && (
        <ImageOverlay url={image} bounds={WORLD_BOUNDS} interactive={false} />
      )}
    </Pane>
  );
}
