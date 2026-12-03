import { useCallback, useRef, useState } from 'react';
import { INITIAL_REGISTRATIONS } from '../data/mockStudents';
import {
  createRegistration,
  getRegistrationPage,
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

  const addRegistration = useCallback(async (formData, billing) => {
    const registration = await createRegistration(formData, billing);
    replaceRegistrations([registration, ...registrationsRef.current.filter((item) => item.id !== registration.id)]);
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

  const markAlertRead = useCallback((id) => updateOne(id, { directorRead: true }), [updateOne]);

  const markAllAlertsRead = useCallback(async () => {
    const unreadIds = registrationsRef.current
      .filter((record) => !record.directorRead)
      .map((record) => record.id);
    await Promise.all(unreadIds.map((id) => updateOne(id, { directorRead: true })));
  }, [updateOne]);

  const shiftToEnrolled = useCallback((id) => updateOne(id, { status: 'Enrolled' }), [updateOne]);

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
    markAllAlertsRead,
    markAlertRead,
  };
}
