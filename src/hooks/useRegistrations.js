import { useState } from 'react';
import { INITIAL_REGISTRATIONS } from '../data/mockStudents';
//import { PRICE_PER_SUBJECT } from '../data/subjects';

export function useRegistrations() {
  const [registrations, setRegistrations] = useState(INITIAL_REGISTRATIONS);

  // 1. Public Form submits a new registration
  const addRegistration = (formData, billing) => {
    const uniqueSuffix = `${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 90)}`;

    const newRecord = {
      ...formData,
      id: `SB-2026-${uniqueSuffix}`,
      baseAmount: billing.baseTotal,
      packageAmount: billing.packageTotal,
      additionalAmount: billing.addOnTotal || 0,
      discountAmount: billing.discountAmount || 0,
      totalAmount: billing.finalTotal,
      discountApplied: billing.discountApplied || 'None',
      status: 'Registered',
      tutorConfirmed: false,
      directorRead: false, // Triggers the in-app notification bell
      createdAt: new Date().toISOString().split('T')[0],
    };

    setRegistrations((prev) => [newRecord, ...prev]);
    return newRecord;
  };

  const markAlertRead = (id) => {
    setRegistrations((prev) =>
      prev.map((reg) => (reg.id === id ? { ...reg, directorRead: true } : reg))
    );
  };

  const markAllAlertsRead = () => {
    setRegistrations((prev) => prev.map((reg) => ({ ...reg, directorRead: true })));
  };

  // 2. Director shifts student from Registered -> Enrolled
  const shiftToEnrolled = (id) => {
    setRegistrations((prev) =>
      prev.map((reg) => (reg.id === id ? { ...reg, status: 'Enrolled' } : reg))
    );
  };

  // 3. Tutor confirms the enrolled student is in their class
  const toggleTutorConfirm = (id) => {
    setRegistrations((prev) =>
      prev.map((reg) =>
        reg.id === id ? { ...reg, tutorConfirmed: !reg.tutorConfirmed } : reg
      )
    );
  };

  return {
    registrations,
    addRegistration,
    shiftToEnrolled,
    toggleTutorConfirm,
    markAllAlertsRead,
    markAlertRead
  };
}