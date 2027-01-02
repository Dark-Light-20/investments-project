import { CdtGateway, CDTRate, CDTTermUnit } from "@dark-light-20/invest-domain";
import * as cheerio from "cheerio";

const parseAmount = (amountText: string): number => {
  const normalizedText = amountText.trim().toLowerCase();
  const isMillions = /\bmillones?\b/.test(normalizedText);
  const numericToken = normalizedText.replace(/[^\d.,]/g, "");
  const normalizedNumber = numericToken.includes(",")
    ? numericToken.replaceAll(".", "").replace(",", ".")
    : numericToken.replaceAll(".", "");
  const amount = Number.parseFloat(normalizedNumber);

  if (Number.isNaN(amount)) {
    throw new Error(`Unable to parse Finandina amount: "${amountText}"`);
  }

  return isMillions ? amount * 1_000_000 : amount;
};

export class CdtService implements CdtGateway {
  private readonly CDT_INFO_URL = process.env.CDT_INFO_URL!;

  async getAllCDTRates(): Promise<CDTRate[]> {
    const response = await fetch(this.CDT_INFO_URL);
    const cdtInfoText = await response.text();

    const cdtDocument = cheerio.load(cdtInfoText);

    const container = cdtDocument("#tasas-digital");
    const amountRangeData = container
      .find(".amount-row .pill.light")
      .first()
      .text()
      .trim();

    const minimumAmountMatch =
      /Desde\s+([\d$,.]+(?:\s+millones?)?)/i.exec(amountRangeData)?.[1];
    const maximumAmountMatch =
      /hasta\s+([\d$,.]+(?:\s+millones?)?)/i.exec(amountRangeData)?.[1];

    if (!minimumAmountMatch || !maximumAmountMatch) {
      throw new Error(
        `Unable to extract Finandina amount range from: "${amountRangeData}"`
      );
    }

    const minimumAmount = parseAmount(minimumAmountMatch);
    const maximumAmount = parseAmount(maximumAmountMatch);

    const rates: CDTRate[] = container
      .find(".table .row")
      .not(".header")
      .map((_, element) => {
        const row = cdtDocument(element);
        const rangeText = row.find(".label").text().trim();
        const rateValueText = row
          .find(".cell")
          .first()
          .text()
          .trim()
          .replace("%", "");

        const rateValue = Number.parseFloat(rateValueText);

        let minimumTerm = 0;
        let maximumTerm = 0;

        if (rangeText.includes(" y ")) {
          const [minText, maxText] = rangeText.split(" y ");
          minimumTerm = Number.parseInt(minText.replaceAll(/\D/g, ""));
          maximumTerm = Number.parseInt(maxText.replaceAll(/\D/g, ""));
        } else {
          minimumTerm = Number.parseInt(rangeText.replaceAll(/\D/g, "")) + 1;
          maximumTerm = Number.MAX_SAFE_INTEGER;
        }

        return {
          rate: rateValue,
          minimumAmount,
          minimumTerm,
          maximumAmount,
          maximumTerm,
          termUnit: CDTTermUnit.DAYS,
        };
      })
      .get();

    return rates;
  }
}
