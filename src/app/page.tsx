import { CatalogWorkspace } from "@/components/catalog/CatalogWorkspace";
import { getCatalogCultivars } from "@/lib/catalog";

export const revalidate = 3600;

export default async function HomePage() {
  const cultivars = await getCatalogCultivars();
  return <CatalogWorkspace cultivars={cultivars} />;
}
