// Tracking snippets from the CMS IDs (lib/trackingSnippets.mjs). Run: npm run test:tracking
import test from "node:test";
import assert from "node:assert/strict";
import { bodyNoscript, headScripts, validIds, verificationMetadata } from "../lib/trackingSnippets.mjs";

test("only IDs in the right format are used", () => {
  const ids = validIds({ gtmId: "GTM-AB12CD3", ga4Id: "G-'); alert(1)//", metaPixelId: "abc", clarityId: "k9x2m4p7qa" });
  assert.deepEqual(ids, { gtmId: "GTM-AB12CD3", clarityId: "k9x2m4p7qa" });
});

test("nothing saved = no scripts", () => {
  assert.deepEqual(headScripts({}), []);
  assert.equal(bodyNoscript({}), "");
  assert.equal(verificationMetadata({}), undefined);
});

test("GA4 and Google Ads share one gtag.js", () => {
  const scripts = headScripts({ ga4Id: "G-ABC123XYZ9", googleAdsId: "AW-123456789" });
  assert.equal(scripts.filter((s) => s.src).length, 1);
  assert.match(scripts[0].src, /gtag\/js\?id=G-ABC123XYZ9$/);
  assert.match(scripts[1].code, /gtag\('config','G-ABC123XYZ9'\);gtag\('config','AW-123456789'\);/);
});

test("GTM gets its head script and body noscript", () => {
  assert.match(headScripts({ gtmId: "GTM-AB12CD3" })[0].code, /'dataLayer','GTM-AB12CD3'\)/);
  assert.match(bodyNoscript({ gtmId: "GTM-AB12CD3" }), /ns\.html\?id=GTM-AB12CD3/);
});

test("verification tokens become Next.js metadata", () => {
  const v = verificationMetadata({ verification: { google: "abc_DEF-123", bing: "B1N6TOKEN", yandex: "", facebook: "bad token" } });
  assert.deepEqual(v, { google: "abc_DEF-123", other: { "msvalidate.01": "B1N6TOKEN" } });
});
