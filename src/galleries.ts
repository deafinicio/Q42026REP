import { months } from "./exhibits";
import type { Photo, Report } from "./report";

export const featureGalleryIds = ["studio", "vr"] as const;
export type FeatureGallery = (typeof featureGalleryIds)[number];

const builtInPhotos: Record<FeatureGallery, Photo[]> = {
  studio: [
    {
      src: "assets/exhibition/studio-concept.webp",
      caption: "Візуалізація Цифрового освітнього простору",
    },
    {
      src: "assets/exhibition/studio-sign.webp",
      caption: "Візуалізація вивіски Цифрового освітнього простору",
    },
  ],
  vr: [
    {
      src: "assets/exhibition/vr-poster.webp",
      caption:
        "Інформаційний плакат про навчальну гру у віртуальній реальності",
    },
    {
      src: "assets/exhibition/vr-route.webp",
      caption: "Ілюстрація віртуального маршруту в парку",
    },
  ],
};

export function isFeatureGallery(id: string): id is FeatureGallery {
  return id === "studio" || id === "vr";
}

export function featurePhotos(id: FeatureGallery, report: Report): Photo[] {
  return report.featurePhotos?.[id] ?? builtInPhotos[id];
}

const emptyPhotos: Photo[] = [];
export function galleryPhotos(id: string, report: Report): Photo[] {
  if (id === "camp") return report.months[0].photos;
  if (id === "results")
    return report.months.slice(1, 4).flatMap((month) => month.photos);
  if (id === "studio")
    return [...report.months[4].photos, ...featurePhotos(id, report)];
  if (id === "vr") return featurePhotos(id, report);
  return emptyPhotos;
}

export function hasGallery(id: string, report: Report) {
  return (
    id === "camp" ||
    isFeatureGallery(id) ||
    (id === "results" && galleryPhotos(id, report).length > 0)
  );
}

export function galleryEditorTab(id: string) {
  if (isFeatureGallery(id))
    return months.length + featureGalleryIds.indexOf(id);
  return id === "results" ? 1 : 0;
}
