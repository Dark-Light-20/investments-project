import { CdtGateway, CDTRate } from "@dark-light-20/invest-domain";
import { cdtRatesFromPageMapper } from "../mappers/cdt.mapper.js";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const BROWSER_HEADERS: Record<string, string> = {
  accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "accept-language": "es-CO,es;q=0.9,en;q=0.8",
  "user-agent": USER_AGENT,
  "sec-ch-ua": '"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
  "sec-ch-ua-mobile": "?0",
  "sec-ch-ua-platform": '"Windows"',
  "sec-fetch-dest": "document",
  "sec-fetch-mode": "navigate",
  "sec-fetch-site": "none",
  "sec-fetch-user": "?1",
  "upgrade-insecure-requests": "1",
};
const DIRECT_TIMEOUT_MS = Number(process.env.CDT_DIRECT_TIMEOUT_MS ?? 20_000);
const MAX_REDIRECTS = 8;

export class CdtService implements CdtGateway {
  private readonly CDT_INFO_URL = process.env.CDT_INFO_URL!;

  async getAllCDTRates(): Promise<CDTRate[]> {
    const html = await this.fetchPageHtml();
    return cdtRatesFromPageMapper(html);
  }

  private async fetchPageHtml(): Promise<string> {
    const cookies = new Map<string, string>();
    let currentUrl = this.CDT_INFO_URL;

    for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount++) {
      const headers: Record<string, string> = { ...BROWSER_HEADERS };
      if (cookies.size > 0) {
        headers.cookie = Array.from(cookies, ([name, value]) =>
          `${name}=${value}`
        ).join("; ");
      }

      const response = await fetch(currentUrl, {
        headers,
        redirect: "manual",
        signal: AbortSignal.timeout(DIRECT_TIMEOUT_MS),
      });

      this.storeCookies(response, cookies);

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) {
          throw new Error(`${response.status} ${response.statusText}`);
        }
        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }

      if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText}`);
      }

      return await response.text();
    }

    throw new Error("Bancolombia rates page exceeded the redirect limit");
  }

  private storeCookies(response: Response, cookies: Map<string, string>): void {
    const headers = response.headers as Headers & {
      getSetCookie?: () => string[];
    };
    const setCookies =
      typeof headers.getSetCookie === "function"
        ? headers.getSetCookie()
        : [headers.get("set-cookie")].filter(
            (value): value is string => Boolean(value)
          );

    for (const setCookie of setCookies) {
      const pair = setCookie.split(";")[0];
      const separator = pair.indexOf("=");
      if (separator <= 0) continue;

      const name = pair.slice(0, separator).trim();
      const value = pair.slice(separator + 1).trim();
      if (name) cookies.set(name, value);
    }
  }
}
