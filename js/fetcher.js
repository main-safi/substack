const PROXY_ENDPOINT = "https://substack-proxxy.vercel.app/api/fetch-article";

export async function fetchSubstackHtml(articleUrl) {
  const endpoint = `${PROXY_ENDPOINT}?url=${encodeURIComponent(articleUrl)}`;
  const res = await fetch(endpoint, { method: "GET" });
  const contentType = res.headers.get("content-type") || "";

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Proxy error (${res.status}): ${errText}`);
  }

  if (contentType.includes("application/json")) {
    const data = await res.json();
    if (data.ok && !data.html) {
      throw new Error("Proxy is still running the {\"ok\":true} test handler.");
    }
    return data.html ?? "";
  }

  return res.text();
}
 
