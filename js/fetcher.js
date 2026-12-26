// Set this to your deployed Vercel/Netlify/Cloudflare Worker proxy URL if you add one.
// Example: "https://your-proxy.vercel.app/api/fetch-article"
const PROXY_ENDPOINT = "https://substack-proxxy.vercel.app/api/fetch-article";

window.ArticleFetcher = {
  async fetchHtml(url) {
    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error("Only http:// and https:// URLs are supported.");
    }

    if (!PROXY_ENDPOINT) {
      throw new Error(
        "Direct browser fetch is blocked by CORS. Use Paste HTML/Text or configure PROXY_ENDPOINT in js/fetcher.js."
      );
    }

    const endpoint = `${PROXY_ENDPOINT}?url=${encodeURIComponent(parsed.toString())}`;
    const response = await fetch(endpoint, { headers: { Accept: "text/html" } });

    if (!response.ok) {
      throw new Error(`Proxy returned HTTP ${response.status}.`);
    }

    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const data = await response.json();
      if (!data.html) throw new Error("Proxy JSON response missing html field.");
      return data.html;
    }

    return response.text();
  }
};
