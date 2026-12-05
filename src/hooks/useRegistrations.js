import { useCallback, useEffect, useRef, useState } from 'react';
import { INITIAL_REGISTRATIONS } from '../data/mockStudents';
import {
  createRegistration,
  enrollRegistration,
  getRegistrationById,
  getRegistrationPage,
  replaceRegistrationSubject,
  retryRegistrationEnrollment,
  updateRegistration,
} from '../services/registrations';

export function useRegistrations() {
  const [registrations, setRegistrations] = useState(INITIAL_REGISTRATIONS);
  const [registrationError, setRegistrationError] = useState('');
  const [hasMoreRegistrations, setHasMoreRegistrations] = useState(false);
  const [loadingMoreRegistrations, setLoadingMoreRegistrations] = useState(false);
  const registrationsRef = useRef(INITIAL_REGISTRATIONS);
  const pendingUpdates = useRef(new Set());
  const pageState = useRef({ cursor: null, search: '' });

  const replaceRegistrations = useCallback((next) => {
    registrationsRef.current = next;
    setRegistrations(next);
  }, []);

  useEffect(() => {
    const processing = registrations.filter((registration) => registration.enrollmentProcessing);
    if (processing.length === 0) return undefined;

    let active = true;
    let polling = false;
    const refresh = async () => {
      if (polling) return;
      polling = true;
      try {
        const results = await Promise.all(processing.map(async (registration) => {
          try {
            return await getRegistrationById(registration.id);
          } catch (error) {
            return { pollingError: error };
          }
        }));
        if (!active) return;

        const refreshed = results.filter((result) => !result?.pollingError);
        const failed = results.find((result) => result?.pollingError)?.pollingError;
        if (refreshed.length > 0) {
          const refreshedById = new Map(refreshed.map((registration) => [registration.id, registration]));
          replaceRegistrations(registrationsRef.current.map((registration) =>
            refreshedById.has(registration.id)
              ? { ...registration, ...refreshedById.get(registration.id) }
              : registration
          ));
          setRegistrationError('');
        } else if (failed) {
          setRegistrationError(`Enrollment is still processing; status refresh will retry. ${failed.message}`);
        }
      } finally {
        polling = false;
      }
    };

    const intervalId = window.setInterval(refresh, 2000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [registrations, replaceRegistrations]);

  const loadRegistrations = useCallback(async (search = '', signal) => {
    const page = await getRegistrationPage({ limit: 50, search }, signal);
    pageState.current = { cursor: page.nextCursor, search };
    setHasMoreRegistrations(Boolean(page.nextCursor));
    setRegistrationError('');
    replaceRegistrations(page.items);
    return page;
  }, [replaceRegistrations]);

  const loadMoreRegistrations = useCallback(async (signal) => {
    if (!pageState.current.cursor || loadingMoreRegistrations) return null;
    setLoadingMoreRegistrations(true);
    try {
      const page = await getRegistrationPage({
        limit: 50,
        cursor: pageState.current.cursor,
        search: pageState.current.search,
      }, signal);
      pageState.current.cursor = page.nextCursor;
      setHasMoreRegistrations(Boolean(page.nextCursor));
      replaceRegistrations([
        ...registrationsRef.current,
        ...page.items.filter((item) => !registrationsRef.current.some((existing) => existing.id === item.id)),
      ]);
      return page;
    } finally {
      setLoadingMoreRegistrations(false);
    }
  }, [loadingMoreRegistrations, replaceRegistrations]);

  const addRegistration = useCallback(async (formData) => {
    const registration = await createRegistration(formData);
    const registrationRecord = { ...registration };
    delete registrationRecord.invoicePdf;
    replaceRegistrations([registrationRecord, ...registrationsRef.current.filter((item) => item.id !== registration.id)]);
    return registration;
  }, [replaceRegistrations]);

  const updateOne = useCallback(async (id, update) => {
    if (pendingUpdates.current.has(id)) return null;
    pendingUpdates.current.add(id);
    try {
      const saved = await updateRegistration(id, update);
      if (!saved) return null;
      replaceRegistrations(registrationsRef.current.map((record) =>
        record.id === id ? { ...record, ...saved } : record
      ));
      setRegistrationError('');
      return saved;
    } catch (error) {
      setRegistrationError(error.message);
      return null;
    } finally {
      pendingUpdates.current.delete(id);
    }
  }, [replaceRegistrations]);

  const applyEnrollmentResult = useCallback((result) => {
    if (result?.registration) {
      replaceRegistrations(registrationsRef.current.map((record) =>
        record.id === result.registration.id ? { ...record, ...result.registration } : record
      ));
    }
    return result;
  }, [replaceRegistrations]);

  const shiftToEnrolled = useCallback(async (id) => {
    const result = await enrollRegistration(id);
    return applyEnrollmentResult(result);
  }, [applyEnrollmentResult]);

  const retryEnrollment = useCallback(async (id) => {
    const result = await retryRegistrationEnrollment(id);
    return applyEnrollmentResult(result);
  }, [applyEnrollmentResult]);

  const replaceSubject = useCallback(async (id, currentSubject, replacementSubject) => {
    const result = await replaceRegistrationSubject(id, currentSubject, replacementSubject);
    if (result?.registration) {
      replaceRegistrations(registrationsRef.current.map((record) =>
        record.id === result.registration.id ? { ...record, ...result.registration } : record
      ));
    }
    return result;
  }, [replaceRegistrations]);

  const toggleTutorConfirm = useCallback((id) => {
    const record = registrationsRef.current.find((item) => item.id === id);
    if (!record) return Promise.resolve(null);
    return updateOne(id, { tutorConfirmed: !record.tutorConfirmed });
  }, [updateOne]);

  return {
    registrations,
    registrationError,
    hasMoreRegistrations,
    loadingMoreRegistrations,
    addRegistration,
    loadRegistrations,
    loadMoreRegistrations,
    shiftToEnrolled,
    toggleTutorConfirm,
    retryEnrollment,
    replaceSubject,
  };
}
