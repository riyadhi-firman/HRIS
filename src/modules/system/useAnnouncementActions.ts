import { Announcement, UserAccount, UserRole } from '../../types';
import { ModuleActionDeps } from '../shared/types';

export interface UseAnnouncementActionsDeps extends Omit<ModuleActionDeps, 'state'> {
  actorRole: UserRole;
  currentUser: UserAccount | null;
}

export function useAnnouncementActions({
  setState,
  appendAudit,
  showToast,
  actorRole,
  currentUser,
}: UseAnnouncementActionsDeps) {
  const handleAddAnnouncement = (
    item: Omit<Announcement, 'id' | 'createdAt' | 'authorName'>,
  ) => {
    if (actorRole === 'Karyawan') {
      showToast('Akses ditolak: hanya Admin atau Supervisor yang dapat membuat pengumuman.');
      return;
    }
    const newAnn: Announcement = {
      ...item,
      id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      authorName: currentUser?.displayName || actorRole,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      announcements: [newAnn, ...prev.announcements],
      auditLogs: appendAudit(prev, 'Sistem', 'Buat Pengumuman', newAnn.title),
    }));
    showToast('Pengumuman internal berhasil dipublikasikan.');
  };

  const handleTogglePinAnnouncement = (id: string) => {
    if (actorRole === 'Karyawan') return;
    setState((prev) => ({
      ...prev,
      announcements: prev.announcements.map((a) =>
        a.id === id ? { ...a, pinned: !a.pinned } : a,
      ),
    }));
  };

  const handleDeleteAnnouncement = (id: string) => {
    if (actorRole === 'Karyawan') {
      showToast('Akses ditolak: hanya Admin atau Supervisor yang dapat menghapus pengumuman.');
      return;
    }
    setState((prev) => {
      const target = prev.announcements.find((a) => a.id === id);
      return {
        ...prev,
        announcements: prev.announcements.filter((a) => a.id !== id),
        auditLogs: appendAudit(
          prev,
          'Sistem',
          'Hapus Pengumuman',
          target?.title ?? id,
        ),
      };
    });
    showToast('Pengumuman dihapus.');
  };

  return {
    handleAddAnnouncement,
    handleTogglePinAnnouncement,
    handleDeleteAnnouncement,
  };
}
