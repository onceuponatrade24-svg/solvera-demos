import type { Metadata } from "next";

const BASE = "https://solvera-demos-one.vercel.app";
export const SOLVERIN_SHARE_IMAGE = `${BASE}/world/pro/solverin-share-empresarial-20261230.jpg`;

/** Client-facing link previews use Solverín; the original creative showcase remains separate. */
export function professionalShare(title: string, description: string, path = "/"): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      title, description, url: BASE + path, siteName: "Solvera Labs", locale: "es_MX", type: "website",
      images: [{ url: SOLVERIN_SHARE_IMAGE, width: 1200, height: 630, type: "image/jpeg", alt: "Solvera Labs: inteligencia artificial para tu negocio. Soluciones y automatizaciones empresariales a la medida." }],
    },
    twitter: { card: "summary_large_image", title, description, images: [SOLVERIN_SHARE_IMAGE] },
  };
}
