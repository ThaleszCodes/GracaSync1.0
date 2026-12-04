export const config = {
  runtime: "edge",
};

const SUPABASE_URL = "https://oywdpselqqzvfqmwnfxv.supabase.co";
const SUPABASE_KEY = "sb_publishable_XhIJDbiyhTopbhuedl8RFw_OpfctQp_";
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type PublicAnnouncement = {
  id: string;
  title?: string;
  body?: string;
  images?: Array<{ path?: string; thumb?: string; w?: number; h?: number }>;
  church_name?: string;
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return char;
    }
  });
}

function summarizeBody(body: string): string {
  const plain = body
    .replace(/\*\*([^*\n]+)\*\*/g, "$1")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1$2")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return "Confira este aviso no GraçaSync.";
  if (plain.length <= 160) return plain;
  return plain.slice(0, 157).trimEnd() + "…";
}

function publicImageUrl(path: string): string {
  const encoded = path
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `${SUPABASE_URL}/storage/v1/object/public/church-branding/${encoded}`;
}

async function fetchAnnouncement(
  id: string,
): Promise<PublicAnnouncement | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/rpc/get_public_announcement`,
      {
        method: "POST",
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ p_id: id }),
        signal: controller.signal,
      },
    );
    if (!res.ok) return null;
    const data = await res.json();
    const row = Array.isArray(data) ? data[0] : data;
    return row && typeof row === "object" ? row : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const id = (url.searchParams.get("id") || "").trim();
  const origin = url.origin;

  const post = UUID_RE.test(id) ? await fetchAnnouncement(id) : null;

  const title = post?.title
    ? post.church_name
      ? `${post.title} · ${post.church_name}`
      : post.title
    : "GraçaSync · Sua igreja mais próxima";
  const description = post?.body
    ? summarizeBody(post.body)
    : "Sua igreja mais próxima. Comunidade, voluntariado e gestão em um só lugar.";
  const firstImage = Array.isArray(post?.images)
    ? post.images.find((img) => img?.path)
    : undefined;
  const image = firstImage?.path
    ? publicImageUrl(firstImage.path)
    : `${origin}/community-welcome.jpg`;
  const canonical = UUID_RE.test(id) ? `${origin}/p/${id}` : origin;

  const safeTitle = escapeHtml(title);
  const safeDescription = escapeHtml(description);
  const safeImage = escapeHtml(image);
  const safeCanonical = escapeHtml(canonical);
  const safeSite = escapeHtml(post?.church_name || "GraçaSync");

  const imageDimensions =
    firstImage?.w && firstImage?.h
      ? `\n  <meta property="og:image:width" content="${Number(firstImage.w)}" />\n  <meta property="og:image:height" content="${Number(firstImage.h)}" />`
      : "";

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle}</title>
  <meta name="description" content="${safeDescription}" />
  <link rel="canonical" href="${safeCanonical}" />
  <meta property="og:locale" content="pt_BR" />
  <meta property="og:type" content="${post ? "article" : "website"}" />
  <meta property="og:site_name" content="${safeSite}" />
  <meta property="og:title" content="${safeTitle}" />
  <meta property="og:description" content="${safeDescription}" />
  <meta property="og:url" content="${safeCanonical}" />
  <meta property="og:image" content="${safeImage}" />${imageDimensions}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${safeTitle}" />
  <meta name="twitter:description" content="${safeDescription}" />
  <meta name="twitter:image" content="${safeImage}" />
</head>
<body>
  <main>
    <h1>${safeTitle}</h1>
    <p>${safeDescription}</p>
    <p><a href="${safeCanonical}">Abrir no GraçaSync</a></p>
  </main>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
