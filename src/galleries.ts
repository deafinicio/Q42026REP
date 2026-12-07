import { exhibits } from "./exhibits";
import type { Photo, Report } from "./report";

export const featureGalleryIds = ["studio", "vr"] as const;
export type FeatureGallery = (typeof featureGalleryIds)[number];

const featurePhotos: Record<FeatureGallery, Photo[]> = {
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

export function hasGallery(id: string) {
  return exhibits.some((room) => room.id === id) || isFeatureGallery(id);
}

export function isFeatureGallery(id: string): id is FeatureGallery {
  return id === "studio" || id === "vr";
}

const emptyPhotos: Photo[] = [];
const illustratedRooms = Object.fromEntries(
  [...exhibits.map((room) => room.id), ...featureGalleryIds].map((id) => [
    id,
    [
      {
        src: `assets/exhibition/${id}.webp`,
        caption: "Ілюстрація залу · фото ще не додано",
      },
    ],
  ]),
);

export function galleryPhotos(id: string, report: Report): Photo[] {
  if (isFeatureGallery(id))
    return report.featurePhotos?.[id] ?? featurePhotos[id];
  return report.months.find((month) => month.id === id)?.photos ?? emptyPhotos;
}

export function presentationPhotos(id: string, report: Report): Photo[] {
  const photos = galleryPhotos(id, report);
  if (photos.length || !hasGallery(id)) return photos;
  return illustratedRooms[id];
}
