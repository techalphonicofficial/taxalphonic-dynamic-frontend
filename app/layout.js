import "./fonts/inter.css";
import "./globals.css";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import FormPopupHost from "@/components/tax-alphonic/forms/FormPopupHost";
import { ThemeProvider } from "@/context/ThemeContext";
import { getFooterNavigation, getHeaderNavigation } from "@/service/navigationService";
import { getSiteSettings } from "@/service/siteSettingsService";
import { preload } from "react-dom";
import { headers } from "next/headers";
import { LANDING_HEADER } from "@/lib/landingHost.mjs";
import { buildSiteIcons } from "@/lib/favicon";
import InlineLinksScanner from "@/components/tax-alphonic/InlineLinksScanner";
import { TrackingBodyEnd, TrackingBodyStart, TrackingHead } from "@/components/seo/SiteTracking";
import { getTracking } from "@/service/trackingService";
import { NO_TRACKING_HEADER, verificationMetadata } from "@/lib/trackingSnippets.mjs";

// Reference type: Sora headings + Inter text, self-hosted (app/fonts/inter.css, files in public/fonts).
// Every page reads the CMS on each request (settings, menus). Without this the built-in 404 page was
// pre-rendered at build time, where the settings fetch (no-store) cannot run, so it came out without
// the site's logo / menus and the build logged "Dynamic server usage" errors (2026-11-13).
export const dynamic = "force-dynamic";

const fontPreload = () => {
  for (const file of ["inter-latin", "sora-latin"]) {
    preload(`/fonts/${file}.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  }
};

// Favicon and Apple touch icon come from Settings → Organization (with /logo.png fallback).
// Site verification meta tags (Google Search Console, Bing, ...) from SEO → Tracking & Analytics.
export async function generateMetadata() {
  const [{ branding }, tracking] = await Promise.all([getSiteSettings(), getTracking()]);
  const verification = verificationMetadata(tracking);
  return {
    title: branding.name || "Tax Alphonic",
    description: "Tax & Compliance Services",
    icons: buildSiteIcons(branding),
    ...(verification ? { verification } : {}),
  };
}

/**
 * Tracking codes for this request (SEO → Tracking & Analytics), or null: never on the CMS preview,
 * and on landing pages only when "Also on landing pages" is on (they have their own codes in
 * Landing Pages → Thank-you page & tracking).
 */
async function trackingFor(requestHeaders, landing) {
  if (requestHeaders.get(NO_TRACKING_HEADER)) return null;
  const tracking = await getTracking();
  if (!tracking?.enabled) return null;
  if (landing && !tracking.includeLandingPages) return null;
  return tracking;
}

// Settings → Website Layout: page width / side space / section gap as :root variables.
// The CSS is built from numbers and known words only (siteSettingsService layoutCss).
function LayoutStyle({ css }) {
  return css ? <style id="ta-layout" dangerouslySetInnerHTML={{ __html: css }} /> : null;
}

export default async function RootLayout({ children }) {
  fontPreload();
  // Landing page subdomains (proxy.js sets this header; it can't come from the browser) render
  // their own header and footer regions (components/tax-alphonic/landing/LandingPage.jsx).
  const requestHeaders = await headers();
  if (requestHeaders.get(LANDING_HEADER)) {
    const [{ layoutCss }, tracking] = await Promise.all([getSiteSettings(), trackingFor(requestHeaders, true)]);
    return (
      <html lang="en">
        <head>
          <TrackingHead tracking={tracking} />
        </head>
        <body>
          <TrackingBodyStart tracking={tracking} />
          <LayoutStyle css={layoutCss} />
          <ThemeProvider>{children}</ThemeProvider>
          {/* [words](url) in CMS text = a link (lib/inlineLinks.js). */}
          <InlineLinksScanner />
          <TrackingBodyEnd tracking={tracking} />
        </body>
      </html>
    );
  }

  const [navigation, footerMenu, { branding, contact, layoutCss }, tracking] = await Promise.all([
    getHeaderNavigation(),
    getFooterNavigation(),
    getSiteSettings(),
    trackingFor(requestHeaders, false),
  ]);

  return (
    <html lang="en">
      <head>
        <TrackingHead tracking={tracking} />
      </head>
      <body>
        <TrackingBodyStart tracking={tracking} />
        <LayoutStyle css={layoutCss} />
        <ThemeProvider>
          <Header navigation={navigation} branding={branding} />
          {children}
          <Footer menu={footerMenu} branding={branding} contact={contact} />
          {/* "#form-<id>" buttons open that form in a popup (landing pages mount their own). */}
          <FormPopupHost />
          <InlineLinksScanner />
        </ThemeProvider>
        <TrackingBodyEnd tracking={tracking} />
      </body>
    </html>
  );
}
