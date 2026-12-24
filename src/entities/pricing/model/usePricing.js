import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_PRICING } from '@shared/config';
import { getPricing, savePricing } from '../api/pricing.js';

export function usePricing() {
  const [pricing, setPricing] = useState(DEFAULT_PRICING);
  const [pricingError, setPricingError] = useState('');
  const [pricingLoading, setPricingLoading] = useState(true);
  const shouldPersist = useRef(false);
  const saveTimer = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    getPricing(controller.signal)
      .then((settings) => {
        if (!controller.signal.aborted) setPricing(settings);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setPricingError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setPricingLoading(false);
      });
    return () => {
      controller.abort();
      clearTimeout(saveTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!shouldPersist.current) return undefined;
    shouldPersist.current = false;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const settings = Object.fromEntries(
        Object.entries(pricing).filter(([key]) => key !== 'offline')
      );
      savePricing(settings)
        .then(setPricing)
        .then(() => setPricingError(''))
        .catch((error) => setPricingError(error.message));
    }, 300);
    return () => clearTimeout(saveTimer.current);
  }, [pricing]);

  const calculateTotal = useCallback((division, subjectCount) => {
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

    const addOnTotal = addOnCount * Number(pricing.hsExtraSubjectPrice);
    const baseTotal = packageTotal + addOnTotal;
    const discountDivision = pricing.discountDivision || 'HS';
    const discountApplied = pricing.discountActive && discountDivision === division;
    const discountPercent = Math.min(100, Math.max(0, Number(pricing.discountPercent) || 0));
    let discountAmount = 0;
    if (discountApplied && division === 'HS') {
      const promotionalPackageTotal = count === 2
        ? Math.min(Number(pricing.hs2Subjects), Number(pricing.hs2PromotionPrice))
        : count >= 3
          ? Math.min(Number(pricing.hs3PlusSubjects), Number(pricing.hs3PromotionPrice))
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
  }, [pricing]);

  const updatePricing = useCallback((updates) => {
    shouldPersist.current = true;
    setPricing((previous) => ({ ...previous, ...updates }));
  }, []);

  const savePricingNow = useCallback(async (settings) => {
    shouldPersist.current = false;
    clearTimeout(saveTimer.current);
    setPricing((previous) => ({ ...previous, ...settings }));
    try {
      const saved = await savePricing(settings);
      setPricing(saved);
      setPricingError('');
      return saved;
    } catch (error) {
      setPricingError(error.message);
      throw error;
    }
  }, []);

  const toggleDiscount = useCallback(() => {
    updatePricing({ discountActive: !pricing.discountActive });
  }, [pricing.discountActive, updatePricing]);

  return {
    pricing,
    pricingError,
    pricingLoading,
    calculateTotal,
    toggleDiscount,
    updatePricing,
    savePricingNow,
  };
}
