import { CDTRate, CDTTermUnit } from "@dark-light-20/invest-domain";
import { CdtSimulatorProps } from "../models/cdt.model.js";
import {
  extractNextFlightPayload,
  extractPropsContaining,
} from "../utils/next-flight.js";

export const cdtRatesFromPageMapper = (html: string): CDTRate[] => {
  const flightPayload = extractNextFlightPayload(html);
  const props = extractPropsContaining(
    flightPayload,
    '"infoService"'
  ) as CdtSimulatorProps | null;

  const amountRanges = props?.amount?.infoService?.settings?.daysRanges?.allRates;
  if (!Array.isArray(amountRanges) || !amountRanges.length) {
    throw new Error("Bancolombia rates page did not contain rate ranges");
  }

  const rates: CDTRate[] = [];

  for (const amountRange of amountRanges) {
    if (!Array.isArray(amountRange.tasas)) continue;
    if (
      !Number.isFinite(amountRange.montoMin) ||
      !Number.isFinite(amountRange.montoMax)
    ) {
      continue;
    }

    for (const termRange of amountRange.tasas) {
      if (
        !Number.isFinite(termRange.minimumDays) ||
        !Number.isFinite(termRange.maximumDays) ||
        !Number.isFinite(termRange.effectiveInterestRate)
      ) {
        continue;
      }

      rates.push({
        rate: termRange.effectiveInterestRate,
        minimumAmount: amountRange.montoMin,
        maximumAmount: amountRange.montoMax,
        minimumTerm: termRange.minimumDays,
        maximumTerm: termRange.maximumDays,
        termUnit: CDTTermUnit.DAYS,
      });
    }
  }

  if (!rates.length) {
    throw new Error("Bancolombia rates page did not contain valid rates");
  }

  return rates;
};
