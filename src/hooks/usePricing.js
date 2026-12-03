import { useState } from 'react';
import {
  DEFAULT_PRICING,
  HS_EXTRA_SUBJECT_PRICE,
  HS_PROMOTION_PRICES,
} from '../data/subjects';

export function usePricing() {
  const [pricing, setPricing] = useState(DEFAULT_PRICING);

  const calculateTotal = (division, subjectCount) => {
    const count = Math.max(0, Math.floor(Number(subjectCount) || 0));
    if (count === 0) {
      return {
        packageTotal: 0,
        addOnCount: 0,
        addOnTotal: 0,
        baseTotal: 0,
        discountAmount: 0,
        finalTotal: 0,
        saved: 0,
        discountApplied: false,
      };
    }

    let packageTotal;
    let addOnCount = 0;
    if (division === 'HS') {
      if (count === 1) packageTotal = Number(pricing.hs1Subject);
      else if (count === 2) packageTotal = Number(pricing.hs2Subjects);
      else packageTotal = Number(pricing.hs3PlusSubjects);
      addOnCount = Math.max(0, count - 3);
    } else {
      packageTotal = count * Number(pricing.uniPerModule);
    }

    const addOnTotal = addOnCount * HS_EXTRA_SUBJECT_PRICE;
    const baseTotal = packageTotal + addOnTotal;
    const discountDivision = pricing.discountDivision || DEFAULT_PRICING.discountDivision;
    const discountApplied = pricing.discountActive && discountDivision === division;
    const discountPercent = Math.min(100, Math.max(0, Number(pricing.discountPercent) || 0));
    let discountAmount = 0;
    if (discountApplied && division === 'HS') {
      const promotionalPackageTotal = count === 2
        ? HS_PROMOTION_PRICES.twoSubjects
        : count >= 3
          ? HS_PROMOTION_PRICES.firstThreeSubjects
          : packageTotal;
      discountAmount = Math.max(0, packageTotal - promotionalPackageTotal);
    } else if (discountApplied) {
      discountAmount = Math.round(packageTotal * discountPercent / 100);
    }
    const finalTotal = baseTotal - discountAmount;
    return {
      packageTotal,
      addOnCount,
      addOnTotal,
      baseTotal,
      finalTotal,
      discountAmount,
      saved: discountAmount,
      discountApplied,
    };
  };

  const toggleDiscount = () => {
    setPricing((prev) => ({ ...prev, discountActive: !prev.discountActive }));
  };

  const updatePricing = (updates) => {
    setPricing((prev) => ({ ...prev, ...updates }));
  };

  return {
    pricing,
    calculateTotal,
    toggleDiscount,
    updatePricing,
  };
}
