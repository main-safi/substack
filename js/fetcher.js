(function (global) {
  "use strict";

  const PROXY_ENDPOINT = "https://substack-proxxy.vercel.app/api/fetch-article";

  function normalizeUrl(rawInput) {
    const trimmed = (rawInput || "").trim();
    if (!trimmed) {
      throw new Error("Please enter a Substack article URL.");
    }

    let parsed;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new Error("That does not look like a valid URL.");
    }

    if (parsed.protocol !== "https:") {
      throw new Error("Only https:// Substack URLs are supported.");
    }

    if (
      parsed.hostname.toLowerCase() === "substack.com" &&
      parsed.pathname.startsWith("/home/post/")
    ) {
      throw new Error(
        "Reader URLs (/home/post/...) are not direct article links. Open the post, copy its publication /p/... URL, or use Paste HTML/Text."
      );
    }

    for (const key of [...parsed.searchParams.keys()]) {
      if (key === "r" || key === "triedRedirect" || key.startsWith("utm_")) {
        parsed.searchParams.delete(key);
      }
    }

    return parsed.toString();
  }

  async function fetchHtml(rawUrl) {
    const cleanUrl = normalizeUrl(rawUrl);
    const endpoint = `${PROXY_ENDPOINT}?url=${encodeURIComponent(cleanUrl)}`;

    let res;
    try {
      res = await fetch(endpoint, { method: "GET" });
    } catch (err) {
      throw new Error(
        `Network/CORS error reaching proxy (${err?.message || "Failed to fetch"}). Check blockers/DNS or use Paste HTML/Text.`
      );
    }

    const contentType = (res.headers.get("content-type") || "").toLowerCase();

    if (!res.ok) {
      let message = `Proxy error (${res.status})`;
      try {
        const data = await res.json();
        if (data?.error) message = `${message}: ${data.error}`;
      } catch {
        const text = await res.text();
        if (text) message = `${message}: ${text.slice(0, 200)}`;
      }
      throw new Error(message);
    }

    if (contentType.includes("application/json")) {
      const data = await res.json();
      if (data?.ok && !data?.html) {
        throw new Error(
          'Proxy is still returning the {"ok":true} test response. Redeploy substack-proxxy.'
        );
      }
      return data?.html ?? "";
    }

    return res.text();
  }

  global.Fetcher = {
    normalizeUrl,
    fetchHtml,
  };
})(window);
