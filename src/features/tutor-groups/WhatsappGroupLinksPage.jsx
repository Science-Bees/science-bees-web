import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, RefreshCw, Save } from 'lucide-react';
import {
  getTutorGroupWhatsappAssignments,
  setTutorGroupWhatsappLink,
} from '@entities/tutor-group';
import styles from './WhatsappGroupLinksPage.module.css';

const EMPTY_GROUPS = [];

export default function WhatsappGroupLinksPage() {
  const [drafts, setDrafts] = useState({});
  const [savingGroupId, setSavingGroupId] = useState('');
  const [saveError, setSaveError] = useState('');
  const [notice, setNotice] = useState('');
  const {
    data: groups = EMPTY_GROUPS,
    error,
    isPending,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['operations-tutor-group-whatsapp'],
    queryFn: ({ signal }) => getTutorGroupWhatsappAssignments(signal),
    retry: false,
  });

  const saveLink = async (event, group) => {
    event.preventDefault();
    const url = drafts[group.groupId] ?? group.whatsappGroupUrl ?? '';
    setSaveError('');
    setNotice('');
    setSavingGroupId(group.groupId);
    try {
      await setTutorGroupWhatsappLink(group.groupId, url.trim());
      await refetch();
      setDrafts((current) => {
        const next = { ...current };
        delete next[group.groupId];
        return next;
      });
      setNotice(`WhatsApp invite saved for ${group.courseCode}, Tier ${group.tier}.`);
    } catch (requestError) {
      setSaveError(requestError.message || 'The WhatsApp invite could not be saved.');
    } finally {
      setSavingGroupId('');
    }
  };

  return (
    <section className={styles.page} aria-labelledby="whatsapp-groups-title">
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Operations</p>
          <h1 id="whatsapp-groups-title">Tutor WhatsApp groups</h1>
          <p>
            Add the invite link for each offering, level, and group tier. A link can
            only be assigned to one tutor group.
          </p>
        </div>
        <button
          type="button"
          className={styles.refreshButton}
          disabled={isFetching}
          onClick={() => refetch()}
        >
          <RefreshCw size={16} className={isFetching ? styles.spinning : undefined} />
          Refresh
        </button>
      </header>

      {error && <p className={styles.error} role="alert">{error.message}</p>}
      {saveError && <p className={styles.error} role="alert">{saveError}</p>}
      {notice && <p className={styles.notice} role="status">{notice}</p>}

      {isPending ? (
        <p className={styles.status} role="status">Loading tutor groups…</p>
      ) : groups.length === 0 ? (
        <p className={styles.status}>There are no active tutor groups to configure.</p>
      ) : (
        <div className={styles.groupList} aria-busy={isFetching}>
          {groups.map((group) => {
            const value = drafts[group.groupId] ?? group.whatsappGroupUrl ?? '';
            const isSaving = savingGroupId === group.groupId;
            return (
              <article className={styles.groupCard} key={group.groupId}>
                <div className={styles.groupDetails}>
                  <p className={styles.eyebrow}>{group.division} · {group.academicYear}</p>
                  <h2>{group.courseCode} · {group.courseName}</h2>
                  <p>
                    {group.gradeOrLevel} · Tier {group.tier} · Tutor: {group.tutorName}
                  </p>
                  {group.whatsappGroupUrl && (
                    <a
                      className={styles.currentLink}
                      href={group.whatsappGroupUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Current invite <ExternalLink size={14} />
                    </a>
                  )}
                </div>
                <form
                  className={styles.linkForm}
                  onSubmit={(event) => saveLink(event, group)}
                >
                  <label htmlFor={`whatsapp-link-${group.groupId}`}>
                    WhatsApp invite URL
                  </label>
                  <input
                    id={`whatsapp-link-${group.groupId}`}
                    type="url"
                    required
                    maxLength={2048}
                    value={value}
                    onChange={(event) => setDrafts((current) => ({
                      ...current,
                      [group.groupId]: event.target.value,
                    }))}
                    placeholder="https://chat.whatsapp.com/…"
                    disabled={isSaving}
                  />
                  <button
                    type="submit"
                    className={styles.saveButton}
                    disabled={isSaving || !value.trim()}
                  >
                    <Save size={16} />
                    {isSaving ? 'Saving…' : group.whatsappGroupUrl ? 'Update invite' : 'Save invite'}
                  </button>
                </form>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
