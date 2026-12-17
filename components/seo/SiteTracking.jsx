import { parse } from "node-html-parser";
import { bodyNoscript, headScripts } from "@/lib/trackingSnippets.mjs";

/*
 * Website tracking (admin: SEO → Tracking & Analytics), rendered by app/layout.js on every page.
 *   <TrackingHead>      inside <head>: the ID snippets (GTM, gtag, Meta Pixel, Clarity, LinkedIn)
 *                       and the <script> / <meta> / <link> / <style> tags of the custom head code.
 *   <TrackingBodyStart> top of <body>: the <noscript> fallbacks, the custom "start of body" code
 *                       and any head-code tag that cannot live in <head> (e.g. <noscript>, <img>).
 *   <TrackingBodyEnd>   end of <body>: the custom "end of body" code.
 * Server-rendered HTML, so the scripts run on a full page load; Next.js page changes keep the
 * root layout, so nothing runs twice. Verification meta tags go through generateMetadata.
 */

// HTML attribute → React prop for the tags allowed in <head>.
const PROP_NAMES = {
  class: "className",
  charset: "charSet",
  "http-equiv": "httpEquiv",
  crossorigin: "crossOrigin",
  referrerpolicy: "referrerPolicy",
  nomodule: "noModule",
  fetchpriority: "fetchPriority",
  hreflang: "hrefLang",
  itemprop: "itemProp",
  imagesrcset: "imageSrcSet",
  imagesizes: "imageSizes",
};
const BOOLEAN_PROPS = new Set(["async", "defer", "nomodule"]);
const HEAD_TAGS = new Set(["script", "meta", "link", "style"]);
// Never taken from custom code: Next.js sets these itself, and <base> would break every link.
const DROPPED_TAGS = new Set(["title", "base", "html", "head", "body"]);

function propsOf(attributes) {
  const props = {};
  for (const [rawName, value] of Object.entries(attributes || {})) {
    const name = rawName.toLowerCase();
    // Inline event handlers and style strings cannot be React props: such a tag goes to the body.
    if (name.startsWith("on") || name === "style") return null;
    if (BOOLEAN_PROPS.has(name)) props[PROP_NAMES[name] || name] = true;
    else props[PROP_NAMES[name] || name] = value;
  }
  return props;
}

/** Custom head code → { head: React elements for <head>, body: HTML left for the top of <body> }. */
export function splitHeadCode(html) {
  const code = String(html || "").trim();
  if (!code) return { head: [], body: "" };
  let root;
  try {
    root = parse(code, { comment: false, blockTextElements: { script: true, noscript: true, style: true } });
  } catch {
    return { head: [], body: code };
  }
  const head = [];
  let body = "";
  root.childNodes.forEach((node, index) => {
    if (node.nodeType !== 1) return; // text / comments
    const tag = String(node.rawTagName || "").toLowerCase();
    if (DROPPED_TAGS.has(tag)) return;
    const props = HEAD_TAGS.has(tag) ? propsOf(node.attributes) : null;
    if (!props) {
      body += node.toString();
      return;
    }
    const key = `custom-${index}`;
    if (tag === "script") {
      const inline = node.rawText || "";
      head.push(inline.trim()
        ? <script key={key} {...props} dangerouslySetInnerHTML={{ __html: inline }} />
        : <script key={key} {...props} />);
    } else if (tag === "style") {
      head.push(<style key={key} {...props} dangerouslySetInnerHTML={{ __html: node.rawText || "" }} />);
    } else if (tag === "meta") {
      if (props.charSet) return; // Next.js writes the charset
      head.push(<meta key={key} {...props} />);
    } else {
      head.push(<link key={key} {...props} />);
    }
  });
  return { head, body };
}

function RawHtml({ html, where }) {
  const code = String(html || "").trim();
  if (!code) return null;
  return (
    <div
      data-ta-tracking={where}
      style={{ display: "contents" }}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: code }}
    />
  );
}

export function TrackingHead({ tracking }) {
  if (!tracking?.enabled) return null;
  const scripts = headScripts(tracking).map((s) =>
    s.src
      ? <script key={s.key} src={s.src} async={s.async} />
      : <script key={s.key} id={`ta-${s.key}`} dangerouslySetInnerHTML={{ __html: s.code }} />
  );
  return (
    <>
      {scripts}
      {splitHeadCode(tracking.headCode).head}
    </>
  );
}

export function TrackingBodyStart({ tracking }) {
  if (!tracking?.enabled) return null;
  const html = [bodyNoscript(tracking), splitHeadCode(tracking.headCode).body, tracking.bodyStartCode]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join("\n");
  return <RawHtml html={html} where="body-start" />;
}

export function TrackingBodyEnd({ tracking }) {
  if (!tracking?.enabled) return null;
  return <RawHtml html={tracking.bodyEndCode} where="body-end" />;
}
