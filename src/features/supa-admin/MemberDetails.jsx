import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CircleOff,
  CreditCard,
  CircleCheck,
  Edit2,
  Info,
  MapPin,
  ShieldCheck,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  deleteStaffMember,
  getAuditLogs,
  normalizeTeamRole,
  STAFF_ROLE_OPTIONS,
  updateTeamAccount,
  updateStaffMember,
  getStaffMemberDetail,
} from '@entities/team-account';
import { Button, Modal } from '@shared/ui';
import styles from './MemberDetails.module.css';

const PROFILE_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'role', label: 'Role & Department' },
  { id: 'finance', label: 'Financial & Banking' },
  { id: 'activity', label: 'Activity & Audit Log' },
];

function formatName(member) {
  const personName = [member.firstName, member.surname].filter(Boolean).join(' ');
  const honorific = member.honorificTitle
    ? `${member.honorificTitle}.`
    : '';
  return [honorific, personName].filter(Boolean).join(' ');
}

function getInitials(member) {
  return [member.firstName, member.surname]
    .filter(Boolean)
    .map((part) => part.trim().charAt(0))
    .join('')
    .toUpperCase() || 'SB';
}

function formatDate(value, options = {}) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-ZA', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
    ...options,
  }).format(date);
}

function formatTimestamp(value) {
  const formatted = formatDate(value, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return formatted ? `${formatted} UTC` : null;
}

function formatCurrency(value) {
  if (value === null || value === undefined) return null;
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency: 'ZAR',
  }).format(value);
}

function InfoItem({ label, value }) {
  return (
    <div className={styles.infoItem}>
      <dt>{label}</dt>
      <dd>{value || 'Not recorded'}</dd>
    </div>
  );
}

function ProfileCard({ title, icon: Icon, className = '', children }) {
  return (
    <section className={`${styles.card} ${className}`}>
      <h2 className={styles.cardTitle}>
        <Icon size={18} aria-hidden="true" />
        {title}
      </h2>
      {children}
    </section>
  );
}

function ProfileFields({ children }) {
  return <dl className={styles.infoGrid}>{children}</dl>;
}

function buildEditForm(member) {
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

export default function MemberDetails({
  member,
  currentUser,
  loading = false,
  error = '',
  onBack,
  onUpdated,
  onDeleted,
}) {
  const [activeTab, setActiveTab] = useState('overview');
  const [editOpen, setEditOpen] = useState(false);
  const [usernameOpen, setUsernameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [statusConfirmOpen, setStatusConfirmOpen] = useState(false);
  const [editForm, setEditForm] = useState(() => buildEditForm(member));
  const [username, setUsername] = useState(member.username || '');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [formError, setFormError] = useState('');
  const [activity, setActivity] = useState([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState('');

  const isSupaDirector = currentUser?.role === 'supa_director';
  const isOperationsManager = currentUser?.role === 'operations_manager';
  const canManageMember = isSupaDirector || isOperationsManager;
  const canViewActivity = canManageMember;
  const isFinanceAssistant = currentUser?.role === 'supporting_role' &&
    currentUser?.department?.trim().toLowerCase() === 'finance';
  const canViewFinancials = isSupaDirector ||
    currentUser?.role === 'financial_officer' ||
    isFinanceAssistant;
  const statusIsInactive = member.status?.toLowerCase() === 'inactive';
  const teamRole = normalizeTeamRole(member.teamRole);
  const roleLabel = STAFF_ROLE_OPTIONS.find(
    (option) => option.value === teamRole,
  )?.label || member.teamRole || 'Staff member';
  useEffect(() => {
    if (activeTab !== 'activity') return undefined;
    const controller = new AbortController();
    getAuditLogs({ pageSize: 100, signal: controller.signal })
      .then((page) => {
        const targetIds = new Set([member.id, member.teamAccountId].filter(Boolean));
        setActivity((page.items || []).filter((entry) =>
          entry.targetReferences?.some((reference) => {
            const separator = reference.indexOf('=');
            return separator >= 0 && targetIds.has(reference.slice(separator + 1));
          }),
        ));
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) setActivityError(loadError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setActivityLoading(false);
      });
    return () => controller.abort();
  }, [activeTab, member.id, member.teamAccountId]);

  const accountPayload = (nextUsername, form = editForm) => ({
    username: nextUsername.trim(),
    firstName: form.firstName.trim(),
    surname: form.surname.trim(),
  });

  const submitAccountUpdate = async (
    event,
    nextUsername,
    form = editForm,
    status,
    updateNormalizedDetails = false,
  ) => {
    event.preventDefault();
    if (!canManageMember || !member.teamAccountId || saving) return;
    setSaving(true);
    setFormError('');
    try {
      const payload = accountPayload(nextUsername, form);
      if (status) payload.status = status;
      const profile = await updateTeamAccount(
        member.teamAccountId,
        payload,
      );
      if (updateNormalizedDetails) {
        const detailPayload = {
          address: form.address,
          contactPersons: form.contactPersons
            .filter((person) => person.fullName.trim())
            .map((person) => ({
              ...person,
              fullName: person.fullName.trim(),
            })),
        };
        await updateStaffMember(member.id, detailPayload);
        const refreshedMember = await getStaffMemberDetail(member.id);
        onUpdated(refreshedMember, form);
      } else {
        onUpdated(profile, form);
      }
      setEditOpen(false);
      setUsernameOpen(false);
    } catch (saveError) {
      setFormError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleMemberStatus = async (confirmed = false) => {
    if (!canManageMember || updatingStatus) return;
    if (!statusIsInactive && !confirmed) {
      setStatusConfirmOpen(true);
      return;
    }
    const status = statusIsInactive ? 'Active' : 'Inactive';
    setUpdatingStatus(true);
    setFormError('');
    try {
      const profile = await updateStaffMember(member.id, {
        status,
      });
      onUpdated(profile, { status });
      setStatusConfirmOpen(false);
    } catch (saveError) {
      setFormError(saveError.message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const confirmDelete = async () => {
    if (!canManageMember || deleting) return;
    setDeleting(true);
    setFormError('');
    try {
      await deleteStaffMember(member.id);
      onDeleted();
    } catch (deleteError) {
      setFormError(deleteError.message);
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const tabContent = useMemo(() => {
    if (activeTab === 'activity') {
      return (
        <section className={styles.activityCard}>
          <h2 className={styles.cardTitle}>
            <ShieldCheck size={18} aria-hidden="true" />
            Activity & Audit Log
          </h2>
          {activityError && <p className={styles.error} role="alert">{activityError}</p>}
          {activityLoading ? (
            <p className={styles.emptyState}>Loading audit activity…</p>
          ) : activity.length === 0 ? (
            <p className={styles.emptyState}>
              No member-specific activity was found in the latest 100 audit events.
            </p>
          ) : (
            <ol className={styles.activityList}>
              {activity.map((entry) => (
                <li key={entry.id}>
                  <time dateTime={entry.occurredAtUtc}>
                    {formatTimestamp(entry.occurredAtUtc)}
                  </time>
                  <strong>{entry.httpMethod} · {entry.endpointName}</strong>
                  <span>{entry.routeTemplate} · Status {entry.statusCode}</span>
                  <small>{entry.actorRoles?.join(', ') || entry.actorId || 'System'}</small>
                </li>
              ))}
            </ol>
          )}
        </section>
      );
    }

    if (activeTab === 'role') {
      return (
        <div className={styles.profileGrid}>
          <ProfileCard title="Department & Role" icon={Users} className={styles.thirdCard}>
            <ProfileFields>
              <InfoItem label="Department" value={member.department} />
              <InfoItem label="Job title" value={member.roleTitle} />
              <InfoItem label="Level" value={roleLabel} />
              <InfoItem label="Reports to" value={null} />
              <InfoItem label="Focus areas" value={null} />
              <InfoItem label="Assigned tutors / workload" value={null} />
            </ProfileFields>
          </ProfileCard>
        </div>
      );
    }

    if (activeTab === 'finance') {
      return canViewFinancials ? (
        <div className={styles.profileGrid}>
          <ProfileCard title="Financials & Banking" icon={CreditCard} className={styles.halfCard}>
            <p className={styles.cardHint}>Visible to authorized finance roles.</p>
            <ProfileFields>
              <InfoItem label="Monthly salary cap" value={formatCurrency(member.monthlySalaryCap)} />
              <InfoItem label="Bank" value={member.bankDetails?.bankName || member.bankName} />
              <InfoItem label="Account type" value={member.bankDetails?.accountType} />
              <InfoItem label="Account holder" value={member.bankDetails?.accountHolderName} />
              <InfoItem label="Account number" value={member.bankDetails?.maskedAccountNumber || member.maskedAccountNumber} />
              <InfoItem label="Branch code" value={member.bankDetails?.branchCode || member.branchCode} />
            </ProfileFields>
            <p className={styles.securityNote}>
              Only the stored masked account number is shown here.
            </p>
          </ProfileCard>
        </div>
      ) : (
        <p className={styles.emptyState}>You are not authorized to view financial details.</p>
      );
    }

    return (
      <div className={styles.profileGrid}>
        <ProfileCard title="Account & Identity" icon={User} className={styles.thirdCard}>
          <div className={styles.usernameRow}>
            <InfoItem label="Username" value={member.username} />
            <button
              type="button"
              className={styles.inlineEdit}
              onClick={() => {
                setUsername(member.username || '');
                setEditForm(buildEditForm(member));
                setFormError('');
                setUsernameOpen(true);
              }}
              disabled={!canManageMember}
              title={canManageMember ? 'Edit username' : 'Supa Director or Operations Manager only'}
            >
              <Edit2 size={14} /> Edit
            </button>
          </div>
          <ProfileFields>
            <InfoItem label="Email" value={member.email} />
            <InfoItem label="Phone" value={null} />
            <InfoItem label="Honorific" value={member.honorificTitle} />
            <InfoItem label="First name" value={member.firstName} />
            <InfoItem label="Surname" value={member.surname} />
            <InfoItem
              label="Must change password"
              value={member.mustChangePassword === null || member.mustChangePassword === undefined
                ? null
                : member.mustChangePassword
                  ? 'Yes'
                  : `No${member.passwordUpdatedAtUtc
                    ? ` (Updated ${formatDate(member.passwordUpdatedAtUtc)})`
                    : ''}`}
            />
          </ProfileFields>
        </ProfileCard>

        <ProfileCard title="Department & Role" icon={Users} className={styles.thirdCard}>
          <ProfileFields>
            <InfoItem label="Department" value={member.department} />
            <InfoItem label="Job title" value={member.roleTitle} />
            <InfoItem label="Level" value={roleLabel} />
            <InfoItem label="Reports to" value={null} />
            <InfoItem label="Focus areas" value={null} />
            <InfoItem label="Assigned tutors / workload" value={null} />
          </ProfileFields>
        </ProfileCard>

        <ProfileCard title="Location & Contact" icon={MapPin} className={styles.thirdCard}>
          <ProfileFields>
            <InfoItem label="Street address" value={member.address?.streetAddress} />
            <InfoItem label="Suburb" value={member.address?.suburb} />
            <InfoItem label="City" value={member.address?.city || member.city} />
            <InfoItem label="Province" value={member.address?.province || member.province} />
            <InfoItem label="Postal code" value={member.address?.postalCode} />
            <InfoItem label="Country" value={null} />
            <InfoItem label="Primary region" value={null} />
          </ProfileFields>
          <h3 className={styles.cardTitle}>Contact persons</h3>
          {member.contactPersons?.length ? (
            <ProfileFields>
              {member.contactPersons.map((person) => (
                <InfoItem
                  key={person.slotNumber}
                  label={`Contact ${person.slotNumber}`}
                  value={[
                    person.fullName,
                    person.relationship,
                    person.phone,
                    person.email,
                  ].filter(Boolean).join(' · ')}
                />
              ))}
            </ProfileFields>
          ) : <p className={styles.emptyState}>No contact persons recorded.</p>}
        </ProfileCard>

        {canViewFinancials && (
          <ProfileCard title="Financials & Banking" icon={CreditCard} className={styles.halfCard}>
            <ProfileFields>
              <InfoItem label="Monthly salary cap" value={formatCurrency(member.monthlySalaryCap)} />
              <InfoItem label="Bank" value={member.bankDetails?.bankName || member.bankName} />
              <InfoItem label="Account type" value={member.bankDetails?.accountType} />
              <InfoItem label="Account holder" value={member.bankDetails?.accountHolderName} />
              <InfoItem label="Account number" value={member.bankDetails?.maskedAccountNumber || member.maskedAccountNumber} />
              <InfoItem label="Branch code" value={member.bankDetails?.branchCode || member.branchCode} />
            </ProfileFields>
            <p className={styles.securityNote}>
              Only the stored masked account number is shown here.
            </p>
          </ProfileCard>
        )}

        <ProfileCard
          title="System Status & Metadata"
          icon={Info}
          className={canViewFinancials ? styles.halfCard : styles.thirdCard}
        >
          <ProfileFields>
            <InfoItem label="Joined" value={formatDate(member.createdAtUtc)} />
            <InfoItem label="Created at" value={formatTimestamp(member.createdAtUtc)} />
            <InfoItem label="Account type" value="Staff Account (Username Login)" />
            <InfoItem label="Last login" value={formatTimestamp(member.lastLoginAtUtc)} />
            <InfoItem label="Status" value={member.status} />
          </ProfileFields>
        </ProfileCard>
      </div>
    );
  }, [
    activeTab,
    activity,
    activityError,
    activityLoading,
    canViewFinancials,
    canManageMember,
    member,
    roleLabel,
  ]);

  return (
    <section className={styles.page} aria-label="Member profile">
      <div className={styles.breadcrumbs}>
        <button type="button" onClick={onBack} aria-label="Back to staff directory">
          <ArrowLeft size={16} /> Team
        </button>
        <span aria-hidden="true">/</span>
        <button type="button" onClick={onBack}>Staff Directory</button>
        <span aria-hidden="true">/</span>
        <span>Member Profile</span>
      </div>
      <section className={styles.banner} aria-label="Member profile summary">
        <div className={styles.identity}>
          <div className={styles.avatar} aria-hidden="true">{getInitials(member)}</div>
          <div className={styles.identityText}>
            <p className={styles.profileKicker}>Member profile</p>
            <h2>{formatName(member) || 'Loading member profile…'}</h2>
            <div className={styles.badges}>
              <span className={styles.roleBadge}>{roleLabel}</span>
              <span className={styles.departmentBadge}>{member.department || 'Department not set'}</span>
              <span
                className={`${styles.statusBadge} ${
                  member.status?.toLowerCase() === 'inactive'
                    ? styles.inactiveStatusBadge
                    : ''
                }`}
              >
                <span aria-hidden="true" />
                {member.status || 'Status unknown'}
              </span>
            </div>
          </div>
        </div>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.actionButton}
            onClick={() => {
              setEditForm(buildEditForm(member));
              setFormError('');
              setEditOpen(true);
            }}
            disabled={!canManageMember || loading}
            title={canManageMember ? 'Edit member name' : 'Supa Director or Operations Manager only'}
          >
            <Edit2 size={15} /> Edit Details
          </button>
          <button
            type="button"
            className={styles.actionButton}
            onClick={toggleMemberStatus}
            disabled={!canManageMember || updatingStatus || loading}
            title={canManageMember
              ? `Make this member ${statusIsInactive ? 'active' : 'inactive'}`
              : 'Supa Director or Operations Manager only'}
          >
            {statusIsInactive
              ? <CircleCheck size={15} />
              : <CircleOff size={15} />}
            {updatingStatus
              ? 'Updating…'
              : `Make ${statusIsInactive ? 'Active' : 'Inactive'}`}
          </button>
          <button
            type="button"
            className={styles.deleteButton}
            onClick={() => {
              setFormError('');
              setDeleteOpen(true);
            }}
            disabled={!canManageMember || deleting || loading}
            title={canManageMember ? 'Soft delete member' : 'Supa Director or Operations Manager only'}
          >
            <Trash2 size={15} /> Delete
          </button>
          
        </div>
      </section>

      {error && <p className={styles.error} role="alert">{error}</p>}
      {formError && !editOpen && !usernameOpen && !deleteOpen && !statusConfirmOpen && (
        <p className={styles.error} role="alert">{formError}</p>
      )}
      {loading && <p className={styles.loading}>Loading member details…</p>}

      <div className={styles.tabs} role="tablist" aria-label="Member profile sections">
        {PROFILE_TABS
          .filter((tab) => tab.id !== 'finance' || canViewFinancials)
          .filter((tab) => tab.id !== 'activity' || canViewActivity)
          .map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={activeTab === tab.id ? styles.activeTab : ''}
            onClick={() => {
              if (tab.id === 'activity' && activeTab !== 'activity') {
                setActivityLoading(true);
                setActivityError('');
              }
              setActiveTab(tab.id);
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {tabContent}

      {editOpen && (
        <div className={styles.modalBackdrop} role="presentation">
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-member-title"
          >
            <header className={styles.modalHeader}>
              <div>
                <p>Member Profile</p>
                <h2 id="edit-member-title">Edit Details</h2>
              </div>
              <button type="button" onClick={() => setEditOpen(false)} aria-label="Close edit details">
                <X size={18} />
              </button>
            </header>
            <form
              className={styles.form}
              onSubmit={(event) => submitAccountUpdate(
                event,
                member.username,
                editForm,
                undefined,
                true,
              )}
            >
              <label>
                <span>First name</span>
                <input
                  required
                  maxLength={80}
                  value={editForm.firstName}
                  onChange={(event) => setEditForm((current) => ({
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
                  value={editForm.surname}
                  onChange={(event) => setEditForm((current) => ({
                    ...current,
                    surname: event.target.value,
                  }))}
                />
              </label>
              <h3 className={styles.cardTitle}>Address</h3>
              {Object.entries(editForm.address).map(([field, value]) => (
                <label key={field}>
                  <span>{field.replace(/[A-Z]/g, (letter) => ` ${letter}`).replace(/^./, (letter) => letter.toUpperCase())}</span>
                  <input
                    maxLength={field === 'streetAddress' ? 240 : 120}
                    value={value}
                    onChange={(event) => setEditForm((current) => ({
                      ...current,
                      address: {
                        ...current.address,
                        [field]: event.target.value,
                      },
                    }))}
                  />
                </label>
              ))}
              <h3 className={styles.cardTitle}>Contact persons</h3>
              {editForm.contactPersons.map((person, index) => (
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
                        onChange={(event) => setEditForm((current) => ({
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
              {formError && <p className={styles.error} role="alert">{formError}</p>}
              <div className={styles.modalActions}>
                <button type="button" className={styles.cancelButton} onClick={() => setEditOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryButton} disabled={saving}>
                  {saving ? 'Saving…' : 'Save Details'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {usernameOpen && (
        <div className={styles.modalBackdrop} role="presentation">
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-username-title"
          >
            <header className={styles.modalHeader}>
              <div>
                <p>Supa Director and Operations Manager</p>
                <h2 id="edit-username-title">Edit Username</h2>
              </div>
              <button type="button" onClick={() => setUsernameOpen(false)} aria-label="Close username form">
                <X size={18} />
              </button>
            </header>
            <form
              className={styles.form}
              onSubmit={(event) => submitAccountUpdate(event, username)}
            >
              <label className={styles.fullWidth}>
                <span>Login username</span>
                <input
                  required
                  maxLength={128}
                  pattern="[^@]+"
                  title="Login usernames cannot contain @."
                  autoComplete="username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                />
              </label>
              <p className={styles.formHint}>
                Usernames may contain underscores but cannot contain @. Existing sessions remain subject to server session policy.
              </p>
              {formError && <p className={styles.error} role="alert">{formError}</p>}
              <div className={styles.modalActions}>
                <button type="button" className={styles.cancelButton} onClick={() => setUsernameOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryButton} disabled={saving}>
                  {saving ? 'Saving…' : 'Save Username'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {deleteOpen && (
        <Modal
          open={deleteOpen}
          title="Soft delete this member?"
          labelledBy="delete-member-title"
          describedBy="delete-member-description"
          onClose={() => {
            if (!deleting) setDeleteOpen(false);
          }}
          footer={(
            <>
              <Button
                variant="secondary"
                onClick={() => setDeleteOpen(false)}
                disabled={deleting}
              >
                Cancel
              </Button>
              <Button variant="danger" onClick={confirmDelete} loading={deleting}>
                Soft delete member
              </Button>
            </>
          )}
        >
          <div className={styles.confirmIcon}><Trash2 size={20} /></div>
          <p id="delete-member-description">
            {formatName(member)} will be removed from active staff lists and their active sessions will be revoked.
            This record will remain in the audit history.
          </p>
          {formError && <p className={styles.error} role="alert">{formError}</p>}
        </Modal>
      )}
      <Modal
        open={statusConfirmOpen}
        title="Make this member inactive?"
        describedBy="inactive-member-description"
        onClose={() => {
          if (!updatingStatus) setStatusConfirmOpen(false);
        }}
        footer={(
          <>
            <Button
              variant="secondary"
              onClick={() => setStatusConfirmOpen(false)}
              disabled={updatingStatus}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => toggleMemberStatus(true)}
              loading={updatingStatus}
            >
              Make inactive
            </Button>
          </>
        )}
      >
        <p id="inactive-member-description">
          {formatName(member)} will be marked inactive. Continue only if this member should no longer have an active team account.
        </p>
        {formError && <p className={styles.error} role="alert">{formError}</p>}
      </Modal>
    </section>
  );
}
