import { CdtGateway, CDTRate } from "@dark-light-20/invest-domain";
import { CDTRS } from "../models/cdt-rs.model.js";
import { CDTRatesMapper } from "../mappers/cdt.mapper.js";

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const MAX_REDIRECTS = 5;

export class CdtService implements CdtGateway {
  private readonly CDT_INFO_URL = process.env.CDT_INFO_URL!;

  async getAllCDTRates(): Promise<CDTRate[]> {
    const data = await this.fetchRatesPayload();
    return CDTRatesMapper(data);
  }

  private async fetchRatesPayload(): Promise<CDTRS> {
    let currentUrl = this.CDT_INFO_URL;
    const cookies = new Map<string, string>();

    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
      const response = await fetch(currentUrl, {
        redirect: "manual",
        headers: {
          accept: "application/json,text/plain,*/*",
          "user-agent": USER_AGENT,
          ...(cookies.size
            ? {
                cookie: Array.from(cookies)
                  .map(([name, value]) => `${name}=${value}`)
                  .join("; "),
              }
            : {}),
        },
      });

      this.storeCookies(response, cookies);

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) {
          throw new Error(
            `Failed to fetch Bancolombia CDT rates: redirect without location (${response.status}).`
          );
        }
        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }

      if (!response.ok) {
        throw new Error(
          `Failed to fetch Bancolombia CDT rates: ${response.status} ${response.statusText}`
        );
      }

      return (await response.json()) as CDTRS;
    }

    throw new Error(
      `Failed to fetch Bancolombia CDT rates: too many redirects (${MAX_REDIRECTS}).`
    );
  }

  private storeCookies(response: Response, cookies: Map<string, string>): void {
    const headers = response.headers as Headers & {
      getSetCookie?: () => string[];
    };
    const rawCookies =
      typeof headers.getSetCookie === "function"
        ? headers.getSetCookie()
        : (headers.get("set-cookie") ?? "")
            .split(/,\s*(?=[^;,\s]+=)/)
            .filter(Boolean);

    for (const rawCookie of rawCookies) {
      const [cookiePair] = rawCookie.split(";");
      const separatorIndex = cookiePair.indexOf("=");
      if (separatorIndex <= 0) continue;
      const name = cookiePair.slice(0, separatorIndex).trim();
      const value = cookiePair.slice(separatorIndex + 1).trim();
      cookies.set(name, value);
    }
  }
}
