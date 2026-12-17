/*
 * Website tracking (admin: SEO → Tracking & Analytics; backend services/trackingCodes.js).
 * Turns the saved IDs into the services' standard snippets. Every ID is checked against its
 * format again here (it goes inside a <script>); an ID that does not match is skipped.
 * Keep the formats in sync with the backend's IDS.
 */

// Set by proxy.js (never trusted from the browser) on pages that must not be tracked: /cms-preview.
export const NO_TRACKING_HEADER = "x-ta-no-tracking";

export const ID_FORMATS = {
  gtmId: /^GTM-[A-Z0-9]{4,12}$/,
  ga4Id: /^G-[A-Z0-9]{4,15}$/,
  googleAdsId: /^AW-\d{6,15}$/,
  metaPixelId: /^\d{8,20}$/,
  clarityId: /^[a-z0-9]{8,14}$/,
  linkedinPartnerId: /^\d{4,12}$/,
};

const TOKEN = /^[A-Za-z0-9_\-=.:+/]{4,200}$/;

/** Only the IDs that match their format. */
export function validIds(tracking = {}) {
  const out = {};
  for (const [key, format] of Object.entries(ID_FORMATS)) {
    const value = String(tracking?.[key] ?? "").trim();
    if (format.test(value)) out[key] = value;
  }
  return out;
}

/**
 * Head scripts: [{ key, src?, async?, code? }]. GA4 and Google Ads share one gtag.js.
 * GA4 counts Next.js page changes itself (enhanced measurement "page changes based on browser
 * history events", on by default); Meta Pixel and Clarity follow history changes as well.
 */
export function headScripts(tracking = {}) {
  const ids = validIds(tracking);
  const out = [];
  if (ids.gtmId) {
    out.push({
      key: "gtm",
      code: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${ids.gtmId}');`,
    });
  }
  const gtagIds = [ids.ga4Id, ids.googleAdsId].filter(Boolean);
  if (gtagIds.length) {
    out.push({ key: "gtag-src", src: `https://www.googletagmanager.com/gtag/js?id=${gtagIds[0]}`, async: true });
    out.push({
      key: "gtag",
      code: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());${gtagIds.map((id) => `gtag('config','${id}');`).join("")}`,
    });
  }
  if (ids.metaPixelId) {
    out.push({
      key: "meta-pixel",
      code: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${ids.metaPixelId}');fbq('track','PageView');`,
    });
  }
  if (ids.clarityId) {
    out.push({
      key: "clarity",
      code: `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${ids.clarityId}");`,
    });
  }
  if (ids.linkedinPartnerId) {
    out.push({
      key: "linkedin",
      code: `_linkedin_partner_id="${ids.linkedinPartnerId}";window._linkedin_data_partner_ids=window._linkedin_data_partner_ids||[];window._linkedin_data_partner_ids.push(_linkedin_partner_id);(function(l){if(!l){window.lintrk=function(a,b){window.lintrk.q.push([a,b])};window.lintrk.q=[]}var s=document.getElementsByTagName("script")[0];var b=document.createElement("script");b.type="text/javascript";b.async=true;b.src="https://snap.licdn.com/li.lms-analytics/insight.min.js";s.parentNode.insertBefore(b,s);})(window.lintrk);`,
    });
  }
  return out;
}

/** <noscript> fallbacks for the top of <body> (HTML string; IDs already checked). */
export function bodyNoscript(tracking = {}) {
  const ids = validIds(tracking);
  const parts = [];
  if (ids.gtmId) parts.push(`<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${ids.gtmId}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>`);
  if (ids.metaPixelId) parts.push(`<noscript><img height="1" width="1" style="display:none" alt="" src="https://www.facebook.com/tr?id=${ids.metaPixelId}&ev=PageView&noscript=1"/></noscript>`);
  if (ids.linkedinPartnerId) parts.push(`<noscript><img height="1" width="1" style="display:none" alt="" src="https://px.ads.linkedin.com/collect/?pid=${ids.linkedinPartnerId}&fmt=gif"/></noscript>`);
  return parts.join("");
}

/** Next.js `metadata.verification` from the saved tokens (meta tags in <head>), or undefined. */
export function verificationMetadata(tracking = {}) {
  const v = tracking?.verification || {};
  const ok = (value) => (TOKEN.test(String(value ?? "").trim()) ? String(value).trim() : "");
  const other = {};
  if (ok(v.bing)) other["msvalidate.01"] = ok(v.bing);
  if (ok(v.pinterest)) other["p:domain_verify"] = ok(v.pinterest);
  if (ok(v.facebook)) other["facebook-domain-verification"] = ok(v.facebook);
  const out = {};
  if (ok(v.google)) out.google = ok(v.google);
  if (ok(v.yandex)) out.yandex = ok(v.yandex);
  if (Object.keys(other).length) out.other = other;
  return Object.keys(out).length ? out : undefined;
}
