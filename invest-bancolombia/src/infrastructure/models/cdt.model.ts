export interface CdtSimulatorTermRange {
  minimumDays: number;
  maximumDays: number;
  effectiveInterestRate: number;
}

export interface CdtSimulatorAmountRange {
  montoMin: number;
  montoMax: number;
  tasas: CdtSimulatorTermRange[];
}

export interface CdtSimulatorProps {
  amount?: {
    infoService?: {
      settings?: {
        daysRanges?: {
          allRates?: CdtSimulatorAmountRange[];
        };
      };
    };
  };
}
