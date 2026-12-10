import type { MetadataRoute } from "next";
import { getCatalogCultivars } from "@/lib/catalog";

export const revalidate = 3600;

function getBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return "https://hitech-nursery.example.com";
  return raw.replace(/\/+$/, "");
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getBaseUrl();
  const cultivars = await getCatalogCultivars();
  const lastModified = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/proforma`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/dpr-vault`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/contract-farming`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.85,
    },
  ];

  const cultivarRoutes: MetadataRoute.Sitemap = cultivars.map((c) => ({
    url: `${baseUrl}/catalog/${c.slug}`,
    lastModified,
    changeFrequency: "daily",
    priority: 0.8,
  }));

  return [...staticRoutes, ...cultivarRoutes];
}
