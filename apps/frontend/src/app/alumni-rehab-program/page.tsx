import "./page.css";
import type { Metadata } from "next";
import AlumniRehabProgram from "@/components/pages/AlumniRehabProgram";
import { fetchPageData, socialImage } from "@/lib/wordpress";
import Header from "@/components/Header";

export const revalidate = 60;

export async function generateMetadata(): Promise<import("next").Metadata> {
  const data = await fetchPageData("alumni-rehab-program");
  return {
    title: data?.seo.title || "Alumni Rehab Program At District Behavioral Health",
    description: data?.seo.description || "",
    ...(data?.seo.canonical ? { alternates: { canonical: data.seo.canonical } } : {}),
    ...(data?.seo.robots ? { robots: data.seo.robots } : {}),
    ...socialImage(data?.seo.ogImage),
  };
}

export default async function Page() {
  const data = await fetchPageData("alumni-rehab-program");
  return (
    <>
      <Header fields={data?.fields} />
      <AlumniRehabProgram {...(data?.fields ?? {})} createdAt={data?.meta.createdAt ?? ""} />
    </>
  );
}
