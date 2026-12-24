import { useEffect, useMemo, useRef, useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { BriefcaseBusiness, GraduationCap, Search, X } from 'lucide-react';
import {
  getTeamTutors,
  getStaffMembers,
  getSupportDirectorySummary,
  getTutorDetail,
  getStaffMemberDetail,
  addStaffMember,
  updateTutorProfile,
  deleteTutorMember,
  formatTeamAccountName,
  getAllowedDepartments,
  getAllowedJobTitles,
  STAFF_ROLE_OPTIONS,
  TEAM_HONORIFIC_TITLES,
  TEAM_MEMBER_STATUS_OPTIONS,
} from '@entities/team-account';
import { Button, EmptyState, Modal, Skeleton, StatusBadge } from '@shared/ui';
import MemberDetails from './MemberDetails.jsx';
import styles from './TeamMembers.module.css';

const EMPTY_ADD_FORM = {
  firstName: '',
  surname: '',
  honorificTitle: '',
  username: '',
  email: '',
  password: '',
  role: '',
  title: '',
  department: '',
  status: '',
};

const PAGE_SIZES = [10, 25, 50, 100];

function DetailGrid({ children }) {
  return <dl className={styles.detailGrid}>{children}</dl>;
}

function DetailItem({ label, value }) {
  return (
    <div className={styles.detailItem}>
      <dt>{label}</dt>
      <dd>{value || '—'}</dd>
    </div>
  );
}

function DetailSection({ title, children }) {
  return (
    <section className={styles.detailSection}>
      <h4>{title}</h4>
      {children}
    </section>
  );
}

function formatDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString();
}

function formatCurrency(value) {
  if (value === null || value === undefined) return null;
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency: 'ZAR',
  }).format(value);
}

function buildProfileForm(member) {
  const contacts = new Map(
    (member.contactPersons || []).map((person) => [person.slotNumber, person]),
  );
  return {
    firstName: member.firstName || '',
    surname: member.surname || '',
    address: {
      streetAddress: member.address?.streetAddress || '',
      suburb: member.address?.suburb || '',
      city: member.address?.city || '',
      province: member.address?.province || '',
      postalCode: member.address?.postalCode || '',
    },
    contactPersons: [1, 2].map((slotNumber) => ({
      slotNumber,
      fullName: contacts.get(slotNumber)?.fullName || '',
      relationship: contacts.get(slotNumber)?.relationship || '',
      phone: contacts.get(slotNumber)?.phone || '',
      email: contacts.get(slotNumber)?.email || '',
    })),
  };
}

export default function TeamMembers({ currentUser }) {
  const isFinanceAssistant = currentUser?.role === 'supporting_role' &&
    currentUser?.department?.trim().toLowerCase() === 'finance';
  const [activeTab, setActiveTab] = useState(
    currentUser?.role === 'financial_officer' || isFinanceAssistant
      ? 'staff'
      : 'tutors',
  );
  const [search, setSearch] = useState('');
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [division, setDivision] = useState('');
  const [status, setStatus] = useState('');
  const [items, setItems] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [selectedMember, setSelectedMember] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [addSubmitting, setAddSubmitting] = useState(false);
  const [addError, setAddError] = useState('');
  const [profileEditOpen, setProfileEditOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({
    firstName: '',
    surname: '',
  });
  const [profileSubmitting, setProfileSubmitting] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [pendingTutorAction, setPendingTutorAction] = useState('');
  const [addForm, setAddForm] = useState({ ...EMPTY_ADD_FORM });
  const loadMoreController = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    loadMoreController.current?.abort();
    loadMoreController.current = null;
    setLoading(true);
    setLoadingMore(false);
    setError('');
    setItems([]);
    setNextCursor(null);

    const timer = window.setTimeout(async () => {
      try {
        const page = activeTab === 'tutors'
          ? await getTeamTutors({
              limit: 50,
              search,
              division,
              signal: controller.signal,
            })
          : isFinanceAssistant
          ? await getSupportDirectorySummary(controller.signal)
          : await getStaffMembers({
              limit: 50,
              search,
              status,
              signal: controller.signal,
            });
        if (!controller.signal.aborted) {
          const supportItems = isFinanceAssistant
            ? (page.items || [])
                .map((item) => ({
                  ...item,
                  status: item.isActive ? 'Active' : 'Inactive',
                }))
                .filter((item) =>
                  `${item.displayName} ${item.role} ${item.department} ${item.status}`
                    .toLowerCase()
                    .includes(search.trim().toLowerCase()) &&
                  (!status || item.status === status))
            : page.items || [];
          setItems(supportItems);
          setNextCursor(page.nextCursor || null);
        }
      } catch (loadError) {
        if (!controller.signal.aborted) setError(loadError.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);

    return () => {
      controller.abort();
      loadMoreController.current?.abort();
      loadMoreController.current = null;
      window.clearTimeout(timer);
    };
  }, [activeTab, search, division, status, refreshKey, isFinanceAssistant]);

  const loadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError('');
    loadMoreController.current?.abort();
    const controller = new AbortController();
    loadMoreController.current = controller;
    try {
      const page = activeTab === 'tutors'
        ? await getTeamTutors({
            cursor: nextCursor,
            limit: 50,
            search,
            division,
            signal: controller.signal,
          })
        : await getStaffMembers({
            cursor: nextCursor,
            limit: 50,
            search,
            status,
            signal: controller.signal,
          });
      if (!controller.signal.aborted) {
        setItems((current) => [...current, ...(page.items || [])]);
        setNextCursor(page.nextCursor);
      }
    } catch (loadError) {
      if (!controller.signal.aborted) setError(loadError.message);
    } finally {
      if (!controller.signal.aborted) setLoadingMore(false);
      if (loadMoreController.current === controller) loadMoreController.current = null;
    }
  };

  const tutorColumns = useMemo(() => [
    {
      id: 'name',
      header: 'Name',
      accessorFn: (tutor) => formatTeamAccountName(tutor),
    },
    { accessorKey: 'username', header: 'Login username' },
    { accessorKey: 'email', header: 'Contact email' },
    { accessorKey: 'division', header: 'Division' },
    { accessorKey: 'subject', header: 'Subject' },
  ], []);

  const staffColumns = useMemo(() => [
    {
      id: 'name',
      header: 'Name',
      accessorFn: (staff) => formatTeamAccountName(staff),
    },
    { accessorKey: 'username', header: 'Login username' },
    { accessorKey: 'email', header: 'Contact email' },
    { accessorKey: 'roleTitle', header: 'Role' },
    { accessorKey: 'department', header: 'Department' },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ getValue }) => {
        const value = getValue();
        return (
          <StatusBadge status={value?.toLowerCase() === 'inactive' ? 'danger' : 'success'}>
            {value}
          </StatusBadge>
        );
      },
    },
  ], []);
  const supportStaffColumns = useMemo(() => [
    { accessorKey: 'displayName', header: 'Name' },
    { accessorKey: 'role', header: 'Role' },
    { accessorKey: 'department', header: 'Department' },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ getValue }) => {
        const value = getValue();
        return (
          <StatusBadge status={value === 'Active' ? 'success' : 'neutral'}>
            {value}
          </StatusBadge>
        );
      },
    },
  ], []);

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack table owns pagination.
  const table = useReactTable({
    data: items,
    columns: activeTab === 'tutors'
      ? tutorColumns
      : isFinanceAssistant
      ? supportStaffColumns
      : staffColumns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    state: { pagination },
    onPaginationChange: setPagination,
  });
  const firstVisibleMember = items.length === 0
    ? 0
    : pagination.pageIndex * pagination.pageSize + 1;
  const lastVisibleMember = Math.min(
    (pagination.pageIndex + 1) * pagination.pageSize,
    items.length,
  );
  const memberProfileOpen = Boolean(selectedMember);
  const staffProfileOpen = activeTab === 'staff' && Boolean(selectedMember);
  const isApprovedTutorDetail = selectedMember?.applicantStatus?.toLowerCase() === 'approved';
  const approvedTutorOfferings = selectedMember?.approvedCourseOfferings || [];

  const switchTab = (tab) => {
    setActiveTab(tab);
    setPagination((current) => ({ ...current, pageIndex: 0 }));
    setSearch('');
    setDivision('');
    setStatus('');
    setSelectedMember(null);
  };

  const openMember = async (member) => {
    setDetailLoading(true);
    setDetailError('');
    setProfileError('');
    setProfileEditOpen(false);
    setSelectedMember({ id: member.id });
    try {
      const detail = activeTab === 'tutors'
        ? await getTutorDetail(member.id)
        : await getStaffMemberDetail(member.id);
      setSelectedMember(detail);
      setProfileForm(buildProfileForm(detail));
    } catch (detailLoadError) {
      setDetailError(detailLoadError.message);
    } finally {
      setDetailLoading(false);
    }
  };

  const closeMember = () => {
    setSelectedMember(null);
    setDetailError('');
    setProfileEditOpen(false);
  };

  const submitProfile = async (event) => {
    event.preventDefault();
    if (!selectedMember || !canManageMember || profileSubmitting) return;
    const accountId = activeTab === 'tutors'
      ? selectedMember.id
      : selectedMember.teamAccountId;
    if (!accountId) return;

    setProfileSubmitting(true);
    setProfileError('');
    try {
      if (activeTab === 'tutors') {
        const payload = {
          firstName: profileForm.firstName,
          surname: profileForm.surname,
        };
        if (selectedMember.onboardingStatus === 'Submitted') {
          payload.address = profileForm.address;
          payload.contactPersons = profileForm.contactPersons
            .filter((person) => person.fullName.trim())
            .map((person) => ({
              ...person,
              fullName: person.fullName.trim(),
            }));
        }
        const profile = await updateTutorProfile(accountId, {
          ...payload,
        });
        setSelectedMember(profile);
      }
      setProfileEditOpen(false);
      setRefreshKey((value) => value + 1);
    } catch (saveError) {
      setProfileError(saveError.message);
    } finally {
      setProfileSubmitting(false);
    }
  };
  const confirmTutorAction = () => {
    const action = pendingTutorAction;
    setPendingTutorAction('');
    if (action === 'delete') deleteTutor();
    if (action === 'deactivate') deactivateTutor();
  };

  const submitNewStaff = async (event) => {
    event.preventDefault();
    setAddSubmitting(true);
    setAddError('');
    try {
      await addStaffMember(addForm);
      setAddModalOpen(false);
      setAddForm({ ...EMPTY_ADD_FORM });
      setRefreshKey((value) => value + 1);
    } catch (addLoadError) {
      setAddError(addLoadError.message);
    } finally {
      setAddSubmitting(false);
    }
  };

  const openAddStaffForm = () => {
    setAddError('');
    setAddModalOpen(true);
  };

  const addDepartmentOptions = getAllowedDepartments(addForm.role);
  const addJobTitleOptions = getAllowedJobTitles(
    addForm.role,
    addForm.department,
  );
  const canManageMember = ['supa_director', 'operations_manager']
    .includes(currentUser?.role?.toLowerCase());

  const deactivateTutor = async () => {
    if (!selectedMember || !canManageMember || profileSubmitting) return;
    setProfileSubmitting(true);
    setProfileError('');
    try {
      const profile = await updateTutorProfile(selectedMember.id, {
        status: 'Inactive',
      });
      setSelectedMember(profile);
      setRefreshKey((value) => value + 1);
    } catch (updateError) {
      setProfileError(updateError.message);
    } finally {
      setProfileSubmitting(false);
    }
  };

  const deleteTutor = async () => {
    if (!selectedMember || !canManageMember || profileSubmitting) return;
    setProfileSubmitting(true);
    setProfileError('');
    try {
      await deleteTutorMember(selectedMember.id);
      closeMember();
      setRefreshKey((value) => value + 1);
    } catch (deleteError) {
      setProfileError(deleteError.message);
    } finally {
      setProfileSubmitting(false);
    }
  };
  const handleStaffUpdated = (profile, updates) => {
    const firstName = profile.firstName ?? selectedMember?.firstName;
    const surname = profile.surname ?? selectedMember?.surname;
    setSelectedMember((current) => current && ({
      ...current,
      name: [firstName, surname].filter(Boolean).join(' ') || current.name,
      firstName,
      surname,
      honorificTitle: profile.honorificTitle ?? current.honorificTitle,
      username: profile.username ?? current.username,
      status: profile.status || updates.status || current.status,
      address: profile.address ?? current.address,
      bankDetails: profile.bankDetails ?? current.bankDetails,
      contactPersons: profile.contactPersons ?? current.contactPersons,
    }));
    setRefreshKey((value) => value + 1);
  };
  const handleStaffDeleted = () => {
    closeMember();
    setRefreshKey((value) => value + 1);
  };

  return (
    <section className={styles.section} aria-labelledby="team-members-title">
      <header className={`${styles.heading} ${staffProfileOpen ? styles.hidden : ''}`}>
        <div>
          <p>
            {currentUser?.role === 'operations_manager' ? 'Operations' : 'Supa Admin'}
          </p>
          <h2 id="team-members-title">Team Members</h2>
        </div>
        {activeTab === 'staff' && currentUser?.role === 'supa_director' && (
          <button
            type="button"
            className={styles.addButton}
            onClick={openAddStaffForm}
            aria-haspopup="dialog"
            aria-expanded={addModalOpen}
            aria-controls="add-staff-dialog"
          >
            Add Staff Member
          </button>
        )}
      </header>

      {!staffProfileOpen && (
        <div className={`${styles.controls} ${memberProfileOpen ? styles.tabOnly : ''}`}>
          {!memberProfileOpen && (
            <>
              <label className={styles.search}>
                <Search size={17} />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPagination((current) => ({ ...current, pageIndex: 0 }));
                  }}
                  placeholder={activeTab === 'tutors'
                    ? 'Search tutors'
                    : 'Search staff members'}
                />
              </label>
              {activeTab === 'tutors' ? (
                <select
                  className={styles.filter}
                  value={division}
                  onChange={(event) => {
                    setDivision(event.target.value);
                    setPagination((current) => ({ ...current, pageIndex: 0 }));
                  }}
                  aria-label="Filter tutors by division"
                >
                  <option value="">All divisions</option>
                  <option value="HS">High School</option>
                  <option value="UNI">University</option>
                </select>
              ) : (
                <select
                  className={styles.filter}
                  value={status}
                  onChange={(event) => {
                    setStatus(event.target.value);
                    setPagination((current) => ({ ...current, pageIndex: 0 }));
                  }}
                  aria-label="Filter staff by status"
                >
                  <option value="">All statuses</option>
                  {TEAM_MEMBER_STATUS_OPTIONS.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              )}
            </>
          )}

          <div className={styles.tabs} role="tablist" aria-label="Team member types">
            {currentUser?.role !== 'financial_officer' && !isFinanceAssistant && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'tutors'}
                className={activeTab === 'tutors' ? styles.activeTab : ''}
                onClick={() => switchTab('tutors')}
              >
                <GraduationCap size={17} /> Tutors
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'staff'}
              className={activeTab === 'staff' ? styles.activeTab : ''}
              onClick={() => switchTab('staff')}
            >
              <BriefcaseBusiness size={17} /> Staff Members
            </button>
          </div>
        </div>
      )}

      {error && !staffProfileOpen && <p className={styles.error} role="alert">{error}</p>}

      <div className={`${styles.tableCard} ${staffProfileOpen ? styles.hidden : ''}`}>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext()
                      )}
                      {{
                        asc: ' ↑',
                        desc: ' ↓',
                      }[header.column.getIsSorted()] ?? ''}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={activeTab === 'tutors' ? 5 : isFinanceAssistant ? 4 : 6}>
                    <Skeleton width="70%" height="1rem" />
                  </td>
                </tr>
              ) : table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td colSpan={activeTab === 'tutors' ? 5 : isFinanceAssistant ? 4 : 6}>
                    <EmptyState
                      title={`No ${activeTab === 'tutors' ? 'tutors' : 'staff members'} found`}
                      description="Try changing the search text or filters."
                    />
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    className={isFinanceAssistant ? undefined : styles.clickableRow}
                    onClick={isFinanceAssistant
                      ? undefined
                      : () => openMember(row.original)}
                    tabIndex={isFinanceAssistant ? undefined : 0}
                    onKeyDown={isFinanceAssistant
                      ? undefined
                      : (event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            openMember(row.original);
                          }
                        }}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id}>
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        ) || '—'}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <footer className={styles.pagination}>
          <label>
            Rows per page
            <select
              value={pagination.pageSize}
              onChange={(event) => table.setPageSize(Number(event.target.value))}
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
          </label>
          <span>
            Showing {firstVisibleMember}–{lastVisibleMember} of {items.length}
            {nextCursor ? ' loaded' : ''}
          </span>
          <div className={styles.pageControls}>
            <button
              type="button"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              Previous
            </button>
            <span>
              Page {pagination.pageIndex + 1} of {Math.max(1, table.getPageCount())}
            </span>
            <button
              type="button"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              Next
            </button>
          </div>
          {nextCursor && (
            <button type="button" onClick={loadMore} disabled={loadingMore}>
              {loadingMore ? 'Loading…' : 'Load 50 more'}
            </button>
          )}
        </footer>
      </div>

      {selectedMember && activeTab === 'staff' && (
        <MemberDetails
          member={selectedMember}
          currentUser={currentUser}
          loading={detailLoading}
          error={detailError}
          onBack={closeMember}
          onUpdated={handleStaffUpdated}
          onDeleted={handleStaffDeleted}
        />
      )}

      {selectedMember && activeTab === 'tutors' && (
        <>
          <button
            type="button"
            className={styles.drawerBackdrop}
            aria-label="Close member details"
            onClick={closeMember}
          />
          <aside className={styles.drawer} aria-label="Team member details">
            <header className={styles.drawerHeader}>
              <div>
                <p>{activeTab === 'tutors' ? 'Tutor Details' : 'Staff Details'}</p>
                <h3>{formatTeamAccountName(selectedMember) || 'Loading…'}</h3>
              </div>
              <button type="button" onClick={closeMember} aria-label="Close details">
                <X size={19} />
              </button>
            </header>

            <div className={styles.drawerContent}>
              {detailLoading && <p className={styles.loading}>Loading full details…</p>}
              {detailError && <p className={styles.error} role="alert">{detailError}</p>}
              {!detailLoading && !detailError && (
                <DetailSection title="Account profile">
                  <DetailGrid>
                    <DetailItem label="First name" value={selectedMember.firstName} />
                    <DetailItem label="Surname" value={selectedMember.surname} />
                    <DetailItem label="Honorific title" value={selectedMember.honorificTitle} />
                    <DetailItem label="Login username" value={selectedMember.username} />
                    <DetailItem label="Contact email (notifications)" value={selectedMember.email} />
                  </DetailGrid>
                  {profileError && !profileEditOpen && (
                    <p className={styles.error} role="alert">{profileError}</p>
                  )}
                  {canManageMember && !profileEditOpen && (
                    <>
                      <button
                        type="button"
                        className={styles.editButton}
                        onClick={() => {
                          setProfileError('');
                          setProfileEditOpen(true);
                        }}
                      >
                        Edit name
                      </button>
                      {selectedMember.tutorStatus !== 'Inactive' && (
                        <button
                          type="button"
                          className={styles.editButton}
                          onClick={() => setPendingTutorAction('deactivate')}
                          disabled={profileSubmitting}
                        >
                          Make inactive
                        </button>
                      )}
                      <button
                        type="button"
                        className={styles.cancelButton}
                        onClick={() => setPendingTutorAction('delete')}
                        disabled={profileSubmitting}
                      >
                        Soft delete
                      </button>
                    </>
                  )}
                  {profileEditOpen && (
                    <form className={styles.addForm} onSubmit={submitProfile}>
                      <label>
                        <span>First name</span>
                        <input
                          required
                          maxLength={80}
                          value={profileForm.firstName}
                          onChange={(event) => setProfileForm((current) => ({
                            ...current,
                            firstName: event.target.value,
                          }))}
                        />
                      </label>
                      <label>
                        <span>Surname</span>
                        <input
                          required
                          maxLength={80}
                          value={profileForm.surname}
                          onChange={(event) => setProfileForm((current) => ({
                            ...current,
                            surname: event.target.value,
                          }))}
                        />
                      </label>
                      {selectedMember.onboardingStatus === 'Submitted' && (
                        <>
                          <h4>Address</h4>
                          {Object.entries(profileForm.address).map(([field, value]) => (
                            <label key={field}>
                              <span>{field.replace(/[A-Z]/g, (letter) => ` ${letter}`).replace(/^./, (letter) => letter.toUpperCase())}</span>
                              <input
                                maxLength={field === 'streetAddress' ? 240 : 120}
                                value={value}
                                onChange={(event) => setProfileForm((current) => ({
                                  ...current,
                                  address: {
                                    ...current.address,
                                    [field]: event.target.value,
                                  },
                                }))}
                              />
                            </label>
                          ))}
                          <h4>Contact persons</h4>
                          {profileForm.contactPersons.map((person, index) => (
                            <div key={person.slotNumber}>
                              <strong>Contact {person.slotNumber}</strong>
                              {['fullName', 'relationship', 'phone', 'email'].map((field) => (
                                <label key={field}>
                                  <span>{field.replace(/[A-Z]/g, (letter) => ` ${letter}`).replace(/^./, (letter) => letter.toUpperCase())}</span>
                                  <input
                                    maxLength={field === 'fullName' ? 160 : field === 'email' ? 254 : 80}
                                    type={field === 'email' ? 'email' : 'text'}
                                    value={person[field]}
                                    required={field === 'fullName' && (
                                      Object.entries(person).some(([key, item]) =>
                                        key !== 'slotNumber' && item.trim())
                                    )}
                                    onChange={(event) => setProfileForm((current) => ({
                                      ...current,
                                      contactPersons: current.contactPersons.map((item, itemIndex) =>
                                        itemIndex === index
                                          ? { ...item, [field]: event.target.value }
                                          : item),
                                    }))}
                                  />
                                </label>
                              ))}
                            </div>
                          ))}
                        </>
                      )}
                      {profileError && <p className={styles.error} role="alert">{profileError}</p>}
                      <button
                        type="submit"
                        className={styles.submitButton}
                        disabled={profileSubmitting}
                      >
                        {profileSubmitting ? 'Saving…' : 'Save profile'}
                      </button>
                      <button
                        type="button"
                        className={styles.cancelButton}
                        onClick={() => setProfileEditOpen(false)}
                      >
                        Cancel
                      </button>
                    </form>
                  )}
                </DetailSection>
              )}
              {!detailLoading && !detailError && activeTab === 'tutors' && (
                <>
                  <DetailGrid>
                    <DetailItem label="Login username" value={selectedMember.username} />
                    <DetailItem label="Contact email (notifications)" value={selectedMember.email} />
                    <DetailItem label="Role" value={selectedMember.role} />
                    <DetailItem label="Title" value={selectedMember.title} />
                    <DetailItem label="Division" value={selectedMember.division} />
                    <DetailItem
                      label="Primary subject"
                      value={selectedMember.applicantStatus?.toLowerCase() === 'approved'
                        ? selectedMember.approvedCourseOfferings?.[0]?.name || selectedMember.subject
                        : selectedMember.subject}
                    />
                    <DetailItem label="City" value={selectedMember.city} />
                    <DetailItem label="Province" value={selectedMember.province} />
                    <DetailItem label="Street address" value={selectedMember.address?.streetAddress} />
                    <DetailItem label="Suburb" value={selectedMember.address?.suburb} />
                    <DetailItem label="Postal code" value={selectedMember.address?.postalCode} />
                    <DetailItem label="Occupation" value={selectedMember.occupation} />
                    <DetailItem label="Bank" value={selectedMember.bankDetails?.bankName} />
                    <DetailItem label="Masked account" value={selectedMember.bankDetails?.maskedAccountNumber} />
                    <DetailItem label="Tutor status" value={selectedMember.tutorStatus} />
                    <DetailItem
                      label="Tutor credentials sent"
                      value={formatDate(selectedMember.tutorCredentialsSentAtUtc)}
                    />
                    <DetailItem label="Must change password" value={selectedMember.mustChangePassword ? 'Yes' : 'No'} />
                    <DetailItem label="Application status" value={selectedMember.applicantStatus} />
                    <DetailItem label="Onboarding status" value={selectedMember.onboardingStatus} />
                    <DetailItem label="Created" value={formatDate(selectedMember.createdAtUtc)} />
                    <DetailItem label="Updated" value={formatDate(selectedMember.updatedAtUtc)} />
                  </DetailGrid>

                  <DetailSection title="Subjects">
                    {isApprovedTutorDetail
                      ? approvedTutorOfferings.length
                        ? approvedTutorOfferings.map((offering) => (
                          <span className={styles.tag} key={offering.id}>
                            {offering.code} · {offering.name} · {offering.gradeOrLevel}
                          </span>
                        ))
                        : selectedMember.subjects?.length
                          ? selectedMember.subjects.map((subject) => (
                            <span className={styles.tag} key={subject}>{subject}</span>
                          ))
                          : <p className={styles.emptyDetail}>No linked course offerings recorded.</p>
                      : selectedMember.subjects?.length
                        ? selectedMember.subjects.map((subject) => (
                          <span className={styles.tag} key={subject}>{subject}</span>
                        ))
                        : <p className={styles.emptyDetail}>No subjects recorded.</p>}
                  </DetailSection>

                  <DetailSection title="Contact persons">
                    {selectedMember.contactPersons?.length
                      ? selectedMember.contactPersons.map((person) => (
                          <span className={styles.tag} key={person.slotNumber}>
                            {[person.fullName, person.relationship, person.phone, person.email]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        ))
                      : <p className={styles.emptyDetail}>No contact persons recorded.</p>}
                  </DetailSection>

                  <DetailSection title="Tutor Groups">
                    {isApprovedTutorDetail
                      ? selectedMember.assignedTutorGroups?.length
                        ? <ul className={styles.detailList}>
                            {selectedMember.assignedTutorGroups.map((group) => (
                              <li key={group.id}>
                                {group.courseCode} · {group.courseName} · Tier {group.tier}
                                {' · '}{group.division} · {group.gradeOrLevel}
                                {' · '}{group.isActive ? 'Active' : 'Inactive'}
                              </li>
                            ))}
                          </ul>
                        : <p className={styles.emptyDetail}>No group yet.</p>
                      : selectedMember.tutorGroups?.length
                      ? <ul className={styles.detailList}>
                          {selectedMember.tutorGroups.map((group) => (
                            <li key={group}>{group}</li>
                          ))}
                        </ul>
                      : <p className={styles.emptyDetail}>No tutor groups recorded.</p>}
                  </DetailSection>

                  <DetailSection title="Availability">
                    {selectedMember.availability?.length
                      ? <ul className={styles.detailList}>
                          {selectedMember.availability.map((slot) => (
                            <li key={slot.id}>
                              {slot.dayOfWeek} · {slot.startTime}–{slot.endTime} · {slot.status}
                            </li>
                          ))}
                        </ul>
                      : <p className={styles.emptyDetail}>No availability recorded.</p>}
                  </DetailSection>
                </>
              )}

              {!detailLoading && !detailError && activeTab === 'staff' && (
                <>
                  <DetailGrid>
                    <DetailItem label="Login username" value={selectedMember.username} />
                    <DetailItem label="Contact email (notifications)" value={selectedMember.email} />
                    <DetailItem label="Role" value={selectedMember.roleTitle} />
                    <DetailItem label="Department" value={selectedMember.department} />
                    <DetailItem label="Status" value={selectedMember.status} />
                    <DetailItem label="Monthly salary cap" value={formatCurrency(selectedMember.monthlySalaryCap)} />
                    <DetailItem label="Bank" value={selectedMember.bankName} />
                    <DetailItem label="Masked account" value={selectedMember.maskedAccountNumber} />
                    <DetailItem label="Branch code" value={selectedMember.branchCode} />
                    <DetailItem label="Team role" value={selectedMember.teamRole} />
                    <DetailItem label="Team account active" value={selectedMember.teamAccountActive === null ? null : selectedMember.teamAccountActive ? 'Yes' : 'No'} />
                    <DetailItem label="Created" value={formatDate(selectedMember.createdAtUtc)} />
                    <DetailItem label="Updated" value={formatDate(selectedMember.updatedAtUtc)} />
                  </DetailGrid>
                </>
              )}
            </div>
          </aside>
        </>
      )}

      {addModalOpen && (
        <div className={styles.modalBackdrop} role="presentation">
          <section
            className={styles.addModal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-staff-title"
            id="add-staff-dialog"
          >
            <header className={styles.modalHeader}>
              <div>
                <p>Team Member</p>
                <h3 id="add-staff-title">Add Staff Member</h3>
              </div>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                aria-label="Close add staff member"
              >
                <X size={19} />
              </button>
            </header>
            <form className={styles.addForm} onSubmit={submitNewStaff}>
              <label>
                <span>First name</span>
                <input
                  required
                  maxLength={80}
                  value={addForm.firstName}
                  onChange={(event) =>
                    setAddForm((current) => ({ ...current, firstName: event.target.value }))
                  }
                />
              </label>
              <label>
                <span>Surname</span>
                <input
                  required
                  maxLength={80}
                  value={addForm.surname}
                  onChange={(event) =>
                    setAddForm((current) => ({ ...current, surname: event.target.value }))
                  }
                />
              </label>
              <label>
                <span>Honorific title</span>
                <select
                  required
                  value={addForm.honorificTitle}
                  onChange={(event) =>
                    setAddForm((current) => ({
                      ...current,
                      honorificTitle: event.target.value,
                    }))
                  }
                >
                  <option value="" disabled>Select a title</option>
                  {TEAM_HONORIFIC_TITLES.map((title) => (
                    <option key={title} value={title}>{title}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Login username</span>
                <input
                  required
                  maxLength={128}
                  pattern="[^@]+"
                  title="Login usernames cannot contain @."
                  autoComplete="username"
                  value={addForm.username}
                  onChange={(event) =>
                    setAddForm((current) => ({ ...current, username: event.target.value }))
                  }
                />
              </label>
              <label>
                <span>Contact email (notifications)</span>
                <input
                  required
                  type="email"
                  maxLength={254}
                  value={addForm.email}
                  onChange={(event) =>
                    setAddForm((current) => ({ ...current, email: event.target.value }))
                  }
                />
              </label>
              <label>
                <span>Temporary password</span>
                <input
                  required
                  type="password"
                  minLength={10}
                  maxLength={256}
                  value={addForm.password}
                  onChange={(event) =>
                    setAddForm((current) => ({ ...current, password: event.target.value }))
                  }
                />
              </label>
              <label>
                <span>Role</span>
                <select
                  required
                  value={addForm.role}
                  onChange={(event) => {
                    const role = event.target.value;
                    const selectedRole = STAFF_ROLE_OPTIONS.find(
                      (option) => option.value === role,
                    );
                    const department = selectedRole?.defaultDepartment || '';
                    setAddForm((current) => ({
                      ...current,
                      role,
                      title: getAllowedJobTitles(role, department)[0] || '',
                      department,
                    }));
                  }}
                >
                  <option value="" disabled>Select a role</option>
                  {STAFF_ROLE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Job title</span>
                <select
                  required
                  value={addForm.title}
                  onChange={(event) => setAddForm((current) => ({
                    ...current,
                    title: event.target.value,
                  }))}
                >
                  <option value="" disabled>Select a job title</option>
                  {addJobTitleOptions.map((title) => (
                    <option key={title} value={title}>{title}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Department</span>
                <select
                  required
                  value={addForm.department}
                  onChange={(event) => {
                    const department = event.target.value;
                    setAddForm((current) => ({
                      ...current,
                      department,
                      title: getAllowedJobTitles(
                        current.role,
                        department,
                      )[0] || '',
                    }));
                  }}
                >
                  <option value="" disabled>Select a department</option>
                  {addDepartmentOptions.map((department) => (
                    <option key={department} value={department}>{department}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Status</span>
                <select
                  required
                  value={addForm.status}
                  onChange={(event) => setAddForm((current) => ({
                    ...current,
                    status: event.target.value,
                  }))}
                >
                  <option value="" disabled>Select a status</option>
                  {TEAM_MEMBER_STATUS_OPTIONS.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </label>
              {addError && <p className={styles.error} role="alert">{addError}</p>}
              <button
                type="submit"
                className={styles.submitButton}
                disabled={addSubmitting}
              >
                {addSubmitting ? 'Adding…' : 'Add Staff Member'}
              </button>
            </form>
          </section>
        </div>
      )}
      <Modal
        open={Boolean(pendingTutorAction)}
        title={pendingTutorAction === 'delete' ? 'Soft-delete this tutor?' : 'Make this tutor inactive?'}
        describedBy="tutor-action-description"
        onClose={() => {
          if (!profileSubmitting) setPendingTutorAction('');
        }}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setPendingTutorAction('')}
              disabled={profileSubmitting}
            >
              Cancel
            </Button>
            <Button
              variant={pendingTutorAction === 'delete' ? 'danger' : 'primary'}
              loading={profileSubmitting}
              onClick={confirmTutorAction}
            >
              {pendingTutorAction === 'delete' ? 'Soft delete tutor' : 'Make inactive'}
            </Button>
          </>
        }
      >
        <p id="tutor-action-description">
          {pendingTutorAction === 'delete'
            ? `${formatTeamAccountName(selectedMember || {})} will no longer be able to sign in.`
            : `${formatTeamAccountName(selectedMember || {})} will be marked inactive. Their record will remain available to authorized staff.`}
        </p>
      </Modal>
    </section>
  );
}
