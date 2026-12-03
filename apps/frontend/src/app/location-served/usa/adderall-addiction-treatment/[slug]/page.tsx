import "./page.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LocationServedUsaAdderallAddictionTreatment from "@/components/templates/LocationServedUsaAdderallAddictionTreatment";
import { fetchPageData, socialImage } from "@/lib/wordpress";
import Header from "@/components/Header";

export const revalidate = 60;
export const dynamicParams = true;

const BASE_PATH = "location-served/usa/adderall-addiction-treatment";

const FALLBACK_SLUGS = ["withdrawal","blue-adderall-risks-withdrawal","how-long-in-your-system"] as string[];

export async function generateStaticParams() {
  const wpUrl = process.env.WORDPRESS_URL;
  if (!wpUrl) return FALLBACK_SLUGS.map((slug) => ({ slug }));
  try {
    const res = await fetch(
      `${wpUrl}/wp-json/builder/v1/pages?path=%2Flocation-served%2Fusa%2Fadderall-addiction-treatment`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return FALLBACK_SLUGS.map((slug) => ({ slug }));
    const pages = (await res.json()) as { slug: string }[];
    return pages.map((p) => ({ slug: p.slug }));
  } catch {
    return FALLBACK_SLUGS.map((slug) => ({ slug }));
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await fetchPageData(`${BASE_PATH}/${slug}`);
  if (!data) return {};
  return {
    title: data.seo.title || undefined,
    description: data.seo.description || undefined,
    ...(data.seo.canonical ? { alternates: { canonical: data.seo.canonical } } : {}),
    ...(data.seo.robots ? { robots: data.seo.robots } : {}),
    ...socialImage(data.seo.ogImage),
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await fetchPageData(`${BASE_PATH}/${slug}`);
  if (!data) notFound();
  return (
    <>
      <Header fields={data.fields} />
      <LocationServedUsaAdderallAddictionTreatment {...data.fields} createdAt={data.meta.createdAt} />
    </>
  );
}
