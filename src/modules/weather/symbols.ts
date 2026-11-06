import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudHail,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
} from "lucide-react";
import type { ComponentType } from "react";
import type { Localized } from "@/lib/i18n/context";

type Icon = ComponentType<{ className?: string }>;

/**
 * An icon and words for MET's symbol codes ("lightrainshowers_day", "heavysnow"). The
 * code's day, night or polar twilight suffix only picks between the sun and the moon.
 */
export function describeSymbol(code: string): { icon: Icon; label: Localized } {
  const [base = "", time = "day"] = code.split("_");
  const night = time === "night";

  if (base.includes("thunder")) {
    return { icon: CloudLightning, label: { en: "Thunder", no: "Torden" } };
  }

  if (base.includes("sleet")) {
    return { icon: CloudHail, label: { en: "Sleet", no: "Sludd" } };
  }

  if (base.includes("snow")) {
    return {
      icon: CloudSnow,
      label: base.startsWith("light")
        ? { en: "Light snow", no: "Lett snø" }
        : base.startsWith("heavy")
          ? { en: "Heavy snow", no: "Kraftig snø" }
          : { en: "Snow", no: "Snø" },
    };
  }

  if (base.includes("rainshowers")) {
    return { icon: CloudDrizzle, label: { en: "Showers", no: "Regnbyger" } };
  }

  if (base.includes("rain")) {
    return {
      icon: CloudRain,
      label: base.startsWith("light")
        ? { en: "Light rain", no: "Lett regn" }
        : base.startsWith("heavy")
          ? { en: "Heavy rain", no: "Kraftig regn" }
          : { en: "Rain", no: "Regn" },
    };
  }

  switch (base) {
    case "clearsky":
      return { icon: night ? Moon : Sun, label: { en: "Clear", no: "Klarvær" } };
    case "fair":
      return { icon: night ? CloudMoon : CloudSun, label: { en: "Fair", no: "Lettskyet" } };
    case "partlycloudy":
      return {
        icon: night ? CloudMoon : CloudSun,
        label: { en: "Partly cloudy", no: "Delvis skyet" },
      };
    case "fog":
      return { icon: CloudFog, label: { en: "Fog", no: "Tåke" } };
    default:
      return { icon: Cloud, label: { en: "Cloudy", no: "Skyet" } };
  }
}
