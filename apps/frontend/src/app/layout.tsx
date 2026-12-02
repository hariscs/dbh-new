import type { Metadata } from "next";
import { Montserrat, Poppins } from "next/font/google";
import localFont from "next/font/local";
import "./base.css";
import "./heading-levels.css";
import Carousels from "@/components/Carousels";
import WidgetInteractions from "@/components/WidgetInteractions";
import GalleryInteractions from "@/components/GalleryInteractions";
import JotformResizer from "@/components/JotformResizer";
import Script from "next/script";
import DeferredStylesheet from "@/components/DeferredStylesheet";
import Footer from "@/components/Footer";
import MobileMenu from "@/components/MobileMenu";
import CtmRouteSwap from "@/components/CtmRouteSwap";
import ExitIntentPopup from "@/components/ExitIntentPopup";
import PreviewBanner from "@/components/PreviewBanner";
import SiteSchema from "@/components/SiteSchema";
import { fetchMenu, SITE_URL } from "@/lib/wordpress";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "District Behavioral Health | Addiction & Mental Health Care",
  description:
    "District Behavioral Health offers compassionate, evidence-based mental health and addiction treatment. Reach out today to start your recovery journey.",
  icons: {
    icon: [{ url: "/favicon.png", type: "image/png", sizes: "512x512" }],
    apple: [{ url: "/apple-touch-icon.png", type: "image/png", sizes: "180x180" }],
  },
  openGraph: {
    type: "website",
    siteName: "District Behavioral Health",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
  },
};

// Body fonts self-hosted via next/font (no external request, no render-blocking, auto-preloaded).
// Exposed as CSS variables that the Elementor stylesheets reference — see base.css / *.css.
// Only the weights actually used across the site (no full 100-900 variable range,
// no italic — figcaption's rare italic falls back to a synthesized oblique).
const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-montserrat",
});
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-poppins",
});
// Heading font (Avenir Next LT Pro), self-hosted + preloaded via next/font/local. The single
// Black face covers the 400–900 range, matching the site's original @font-face behavior.
const avenir = localFont({
  src: "../../public/fonts/AvenirLTProBlack.ttf",
  weight: "400 900",
  style: "normal",
  display: "swap",
  variable: "--font-avenir",
});

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Unlike the page fields the note below refers to, the menu is global and fetched
  // with a revalidate window, so awaiting it here keeps routes statically rendered.
  // MobileMenu is a client component and cannot fetch it itself.
  const menu = await fetchMenu();
  return (
    <html lang="en" className={`${montserrat.variable} ${poppins.variable} ${avenir.variable}`}>
      <head>
      <link rel="preload" as="script" href="https://224733.tctm.co/t.js" />
      <noscript>
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/4.7.0/css/font-awesome.min.css?ver=7.0.1" />
        <link rel="stylesheet" href="https://cdn.trustindex.io/assets/widget-presetted-css/v2/80-light-background.css" />
      </noscript>
      </head>
      <body className="elementor-default elementor-page-0">
        <DeferredStylesheet href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/4.7.0/css/font-awesome.min.css?ver=7.0.1" />
        {/* 80-light-background.css (TrustIndex preset) is loaded on-demand by
            TrustIndexWidget when the reviews section nears the viewport. */}
        <noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-MGF7WNCV" height="0" width="0" style={{display:"none",visibility:"hidden"}} /></noscript>
        {/* <Header /> is rendered by each page, not here: the call-us number comes
            from that page's builder fields, and a layout cannot read page data
            without making every route dynamic. See src/lib/phone.ts. */}
        <MobileMenu items={menu} />
        <main>{children}</main>
        <Footer />
        <WidgetInteractions />
        <GalleryInteractions />
        <Carousels />
        <JotformResizer />
        <CtmRouteSwap />
        <ExitIntentPopup />
        <Script id="third-party-loader" strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: `(function(){var E=['scroll','click','touchstart','keydown','pointerdown'];function once(fn,delay,afterLoad){var done=false;function run(){if(done)return;done=true;fn();for(var k=0;k<E.length;k++)removeEventListener(E[k],run);}for(var k=0;k<E.length;k++)addEventListener(E[k],run,{passive:true,once:true});function arm(){setTimeout(run,delay);}if(afterLoad&&document.readyState!=='complete')addEventListener('load',arm,{once:true});else arm();}once(function(){(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','GTM-MGF7WNCV');},10000,true);once(function(){var a=document.createElement('script');a.src='https://js.talkfurther.com/talkfurther_init.min.js';a.async=true;document.head.appendChild(a);},5000,true);}());` }} />
        <Script id="body-style-guard" strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: `(function(){var i=false;['click','touchstart','keydown'].forEach(function(e){document.addEventListener(e,function(){i=true;},{once:true,capture:true});});var o=new MutationObserver(function(){if(i)return;if(document.body.style.overflow==='hidden')document.body.style.overflow='';if(document.body.style.touchAction==='none')document.body.style.touchAction='';});o.observe(document.body,{attributes:true,attributeFilter:['style']});}());` }} />
        <SiteSchema />
        <PreviewBanner />
      </body>
    </html>
  );
}
