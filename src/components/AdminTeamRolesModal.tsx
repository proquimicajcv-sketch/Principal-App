import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  GENERAL_COORDINATOR_NAME,
  GENERAL_COORDINATOR_TITLE,
  INSTITUTIONAL_DOMAIN,
  ROLE_ICONS,
  SUGGESTED_RANKS,
} from '../data/initialData';
import { normalizeInstitutionalEmail } from '../lib/firebase';
import { compressImageFileToDataUrl } from '../lib/imageUtils';
import type {
  InvitationItem,
  MedalAwardItem,
  MemberProfile,
  RoleColor,
  RoleItem,
} from '../types/board';
import { Avatar } from './Avatar';

interface AdminTeamRolesModalProps {
  open: boolean;
  isAdmin: boolean;
  currentUserId: string;
  members: MemberProfile[];
  memberEmails: Record<string, string>;
  roles: RoleItem[];
  invitations: InvitationItem[];
  awards: MedalAwardItem[];
  onClose: () => void;
  onAssignMember: (payload: {
    memberId: string;
    roleId: string;
    roleName: string;
    rank: string;
    isAdmin: boolean;
    status: 'active' | 'pending';
    memberEmail?: string;
    displayName?: string;
  }) => Promise<void>;
  onUpdateMemberPhoto: (memberId: string, photoURL: string) => Promise<void>;
  onAddManualMember: (payload: {
    email: string;
    displayName: string;
    roleId: string;
    roleName: string;
    rank: string;
    isAdmin: boolean;
    photoURL?: string;
  }) => Promise<void>;
  onDeleteMember?: (memberId: string) => Promise<void>;
  onDeleteInvitation: (email: string, removeAdminEmail: boolean) => Promise<void>;
  onCreateRole: (payload: {
    name: string;
    rank: string;
    level: number;
    color: RoleColor;
    icon: string;
    description: string;
  }) => Promise<void>;
  onDeleteRole: (roleId: string) => Promise<void>;
  onOpenGrantMedalForMember: (memberId: string) => void;
}

type ModalTab = 'members' | 'invite' | 'roles';

export function AdminTeamRolesModal({
  open,
  isAdmin,
  currentUserId,
  members,
  memberEmails,
  roles,
  invitations,
  awards,
  onClose,
  onAssignMember,
  onUpdateMemberPhoto,
  onAddManualMember,
  onDeleteMember,
  onDeleteInvitation,
  onCreateRole,
  onDeleteRole,
  onOpenGrantMedalForMember,
}: AdminTeamRolesModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>('members');
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editRoleId, setEditRoleId] = useState('');
  const [editRank, setEditRank] = useState('');
  const [editIsAdmin, setEditIsAdmin] = useState(false);
  const [editStatus, setEditStatus] = useState<'active' | 'pending'>('active');

  // Manual member creation state (@sps.ed.cr)
  const [newEmailInput, setNewEmailInput] = useState('');
  const [newName, setNewName] = useState('');
  const [newRoleId, setNewRoleId] = useState('');
  const [newRank, setNewRank] = useState(SUGGESTED_RANKS[3]);
  const [newIsAdmin, setNewIsAdmin] = useState(false);
  const [newPhotoURL, setNewPhotoURL] = useState('');
  const newMemberFileRef = useRef<HTMLInputElement>(null);

  // Create custom role form state
  const [roleName, setRoleName] = useState('');
  const [roleRank, setRoleRank] = useState(SUGGESTED_RANKS[2]);
  const [roleLevel, setRoleLevel] = useState(2);
  const [roleColor, setRoleColor] = useState<RoleColor>('lilac');
  const [roleIcon, setRoleIcon] = useState('fact_check');
  const [roleDesc, setRoleDesc] = useState('');

  const [statusMessage, setStatusMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const photoUploadMemberRef = useRef<string | null>(null);
  const memberPhotoFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (roles.length > 0 && !newRoleId) {
      const def = roles.find((r) => r.id === 'secretaria') || roles[0];
      setNewRoleId(def.id);
      setNewRank(def.rank);
    }
  }, [roles, newRoleId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const startEditingMember = (m: MemberProfile) => {
    setEditingMemberId(m.id);
    setEditRoleId(m.roleId);
    setEditRank(m.rank);
    setEditIsAdmin(m.isAdmin);
    setEditStatus(m.status);
    setStatusMessage('');
  };

  const handleSaveMember = async (m: MemberProfile) => {
    setBusy(true);
    setStatusMessage('');
    try {
      const chosenRole = roles.find((r) => r.id === editRoleId);
      await onAssignMember({
        memberId: m.id,
        roleId: chosenRole ? chosenRole.id : editRoleId || 'secretaria',
        roleName: chosenRole ? chosenRole.name : m.roleName,
        rank: editRank.trim() || chosenRole?.rank || m.rank,
        isAdmin: editIsAdmin,
        status: editStatus,
        memberEmail: memberEmails[m.uid] || m.email,
        displayName: m.displayName,
      });
      setEditingMemberId(null);
      setStatusMessage(`Rol y rango actualizados para ${m.displayName}.`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Error al actualizar.');
    } finally {
      setBusy(false);
    }
  };

  const handleMemberPhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = photoUploadMemberRef.current;
    if (!file || !targetId) return;
    setBusy(true);
    try {
      const compressed = await compressImageFileToDataUrl(file, 420, 0.82);
      await onUpdateMemberPhoto(targetId, compressed);
      setStatusMessage('Foto actualizada correctamente.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'No se pudo subir la foto.');
    } finally {
      setBusy(false);
      if (memberPhotoFileInputRef.current) memberPhotoFileInputRef.current.value = '';
    }
  };

  const handleNewMemberPhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFileToDataUrl(file, 420, 0.82);
      setNewPhotoURL(compressed);
    } catch {
      setStatusMessage('No se pudo procesar la foto seleccionada.');
    } finally {
      if (newMemberFileRef.current) newMemberFileRef.current.value = '';
    }
  };

  const handleAddManualSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmailInput.trim()) return;
    const normalizedEmail = normalizeInstitutionalEmail(newEmailInput);
    if (!normalizedEmail.endsWith(INSTITUTIONAL_DOMAIN)) {
      setStatusMessage(
        `El correo institucional debe terminar en ${INSTITUTIONAL_DOMAIN} (ejemplo: nombre.apellido${INSTITUTIONAL_DOMAIN}).`
      );
      return;
    }

    setBusy(true);
    setStatusMessage('');
    try {
      const chosenRole = roles.find((r) => r.id === newRoleId);
      await onAddManualMember({
        email: normalizedEmail,
        displayName: newName.trim(),
        roleId: chosenRole?.id || 'secretaria',
        roleName: chosenRole?.name || 'Secretaría',
        rank: newRank.trim() || chosenRole?.rank || 'Gestión Administrativa',
        isAdmin: newIsAdmin,
        photoURL: newPhotoURL,
      });
      setNewEmailInput('');
      setNewName('');
      setNewIsAdmin(false);
      setNewPhotoURL('');
      setStatusMessage(
        `Integrante agregado al equipo con correo ${normalizedEmail}. Ya puedes asignarle tareas y medallas.`
      );
      setActiveTab('members');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Error al agregar persona.');
    } finally {
      setBusy(false);
    }
  };

  const handleRoleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!roleName.trim() || !roleRank.trim()) return;
    setBusy(true);
    setStatusMessage('');
    try {
      await onCreateRole({
        name: roleName.trim(),
        rank: roleRank.trim(),
        level: roleLevel,
        color: roleColor,
        icon: roleIcon,
        description: roleDesc.trim() || `Rol institucional de ${roleName.trim()}.`,
      });
      setRoleName('');
      setRoleDesc('');
      setStatusMessage('Nuevo rol creado y disponible para asignar.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Error al crear rol.');
    } finally {
      setBusy(false);
    }
  };

  const pendingCount = members.filter((m) => m.status === 'pending').length;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-mauve-slate/70 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="team-roles-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90vh] rounded-[28px] bg-surface-container-high text-on-surface-container-high border border-outline-variant shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <header className="px-6 py-4 border-b border-outline-variant flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="team-roles-title" className="font-headline text-[20px] font-semibold">
              {isAdmin ? 'Gestión de Equipo, Roles y Rangos' : 'Directorio del Equipo Directivo'}
            </h2>
            <p className="text-[12px] text-soft-lilac">
              {GENERAL_COORDINATOR_NAME} · {GENERAL_COORDINATOR_TITLE} · Dominio {INSTITUTIONAL_DOMAIN}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar gestión de equipo"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container text-soft-lilac hover:text-on-surface border border-outline-variant"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        {/* Hidden photo uploader for admin avatar updates */}
        <input
          ref={memberPhotoFileInputRef}
          type="file"
          accept="image/*"
          onChange={handleMemberPhotoChange}
          className="hidden"
        />

        {/* Navigation Tabs */}
        {isAdmin && (
          <div className="px-6 pt-3 pb-2 border-b border-outline-variant/60 flex items-center gap-2 overflow-x-auto shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('members')}
              className={`px-4 py-1.5 rounded-full text-[12px] font-label font-medium whitespace-nowrap transition-colors ${
                activeTab === 'members'
                  ? 'bg-column-header text-on-column-header'
                  : 'bg-surface-container text-soft-lilac hover:text-on-surface'
              }`}
            >
              Equipo ({members.length})
              {pendingCount > 0 ? ` · ${pendingCount} pendiente${pendingCount > 1 ? 's' : ''}` : ''}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('invite')}
              className={`px-4 py-1.5 rounded-full text-[12px] font-label font-medium whitespace-nowrap transition-colors ${
                activeTab === 'invite'
                  ? 'bg-column-header text-on-column-header'
                  : 'bg-surface-container text-soft-lilac hover:text-on-surface'
              }`}
            >
              + Agregar Persona (@sps.ed.cr)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('roles')}
              className={`px-4 py-1.5 rounded-full text-[12px] font-label font-medium whitespace-nowrap transition-colors ${
                activeTab === 'roles'
                  ? 'bg-column-header text-on-column-header'
                  : 'bg-surface-container text-soft-lilac hover:text-on-surface'
              }`}
            >
              Roles y Rangos ({roles.length})
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto organic-scroll p-6 flex flex-col gap-4">
          {statusMessage && (
            <div className="rounded-[16px] bg-secondary-container text-on-secondary-container px-4 py-2.5 text-[12px] flex items-center justify-between gap-2">
              <span>{statusMessage}</span>
              <button
                type="button"
                onClick={() => setStatusMessage('')}
                className="text-on-secondary-container/80 hover:text-white"
              >
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            </div>
          )}

          {/* TAB 1: MEMBERS & ACCOUNTS */}
          {activeTab === 'members' && (
            <div className="flex flex-col gap-3">
              {members.map((member) => {
                const isEditing = editingMemberId === member.id;
                const email = memberEmails[member.uid] || member.email;
                const isPending = member.status === 'pending';
                const memberAwards = awards.filter((a) => a.recipientId === member.uid);

                return (
                  <div
                    key={member.id}
                    className={`rounded-[20px] p-4 border transition-colors ${
                      isPending
                        ? 'bg-surface-container border-soft-lilac'
                        : 'bg-surface-container border-outline-variant'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative">
                          <Avatar
                            name={member.displayName}
                            photoURL={member.photoURL}
                            sizeClass="w-12 h-12"
                            borderClass={
                              member.isAdmin
                                ? 'border-2 border-sage-green'
                                : 'border border-soft-lilac'
                            }
                          />
                          {isAdmin && (
                            <button
                              type="button"
                              title="Cambiar foto"
                              onClick={() => {
                                photoUploadMemberRef.current = member.id;
                                memberPhotoFileInputRef.current?.click();
                              }}
                              className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-primary-soft text-on-primary-soft flex items-center justify-center hover:bg-sage-green transition-colors"
                            >
                              <span className="material-symbols-outlined text-[12px]">
                                photo_camera
                              </span>
                            </button>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <p className="font-title text-[14px] font-medium text-on-surface">
                              {member.displayName}
                            </p>
                            <span className="text-[11px] font-mono text-soft-lilac">
                              {member.handle}
                            </span>
                            {member.uid === currentUserId && (
                              <span className="text-[11px] text-sage-green font-medium">· Tú</span>
                            )}
                          </div>
                          <p className="text-[12px] text-soft-lilac">
                            {member.roleName} · {member.rank}
                            {member.isAdmin ? ' · Coordinación General' : ''}
                          </p>
                          {email && (
                            <p className="text-[11px] font-mono text-outline mt-0.5 truncate">
                              {email}
                            </p>
                          )}

                          {/* Member earned medals mini showcase */}
                          {memberAwards.length > 0 && (
                            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                              {memberAwards.slice(0, 5).map((aw) =>
                                aw.medalKind === 'ai_medal' && aw.medalImageUrl ? (
                                  <img
                                    key={aw.id}
                                    src={aw.medalImageUrl}
                                    alt={aw.medalName}
                                    title={`${aw.medalName}: ${aw.reason}`}
                                    className="w-7 h-7 object-contain bg-transparent drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
                                  />
                                ) : (
                                  <span
                                    key={aw.id}
                                    title={`${aw.medalName}: ${aw.reason}`}
                                    className="material-symbols-outlined material-symbols-filled text-[18px]"
                                    style={{ color: aw.medalAccent || '#E8B84B' }}
                                  >
                                    {aw.medalIcon || 'star'}
                                  </span>
                                )
                              )}
                              {memberAwards.length > 5 && (
                                <span className="text-[10px] font-mono text-soft-lilac">
                                  +{memberAwards.length - 5}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {isPending && (
                          <span className="text-[11px] font-label font-medium text-primary-soft mr-1">
                            Pendiente
                          </span>
                        )}
                        {isAdmin && !isEditing && (
                          <>
                            <button
                              type="button"
                              onClick={() => onOpenGrantMedalForMember(member.uid)}
                              title={`Otorgar medalla a ${member.displayName}`}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-container-high border border-outline-variant text-[12px] font-label text-[#E8B84B] hover:border-[#E8B84B] transition-colors whitespace-nowrap"
                            >
                              <span className="material-symbols-outlined text-[15px]">
                                workspace_premium
                              </span>
                              <span>Medalla</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditingMember(member)}
                              className="px-3 py-1.5 rounded-full bg-surface-container-high border border-outline-variant text-[12px] font-label text-on-surface hover:border-sage-green transition-colors whitespace-nowrap"
                            >
                              Rol / rango
                            </button>
                            {onDeleteMember &&
                              member.id !== 'lic_dhylana_cespedes' &&
                              member.uid !== currentUserId && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteMember(member.id)}
                                  title="Quitar del directorio"
                                  aria-label={`Quitar a ${member.displayName}`}
                                  className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-surface-container-high text-soft-lilac hover:text-error border border-outline-variant"
                                >
                                  <span className="material-symbols-outlined text-[16px]">
                                    delete
                                  </span>
                                </button>
                              )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Inline Role & Rank Editor (Admin) */}
                    {isAdmin && isEditing && (
                      <div className="mt-4 pt-4 border-t border-outline-variant grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex flex-col gap-1">
                          <label className="text-[11px] font-label text-soft-lilac">Rol asignado</label>
                          <select
                            value={editRoleId}
                            onChange={(e) => {
                              setEditRoleId(e.target.value);
                              const found = roles.find((r) => r.id === e.target.value);
                              if (found) setEditRank(found.rank);
                            }}
                            className="rounded-[14px] bg-surface-container-high border border-outline-variant px-3 py-1.5 text-[13px] text-on-surface focus:border-sage-green focus:outline-none"
                          >
                            {roles.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[11px] font-label text-soft-lilac">Rango / Jerarquía</label>
                          <input
                            type="text"
                            value={editRank}
                            onChange={(e) => setEditRank(e.target.value)}
                            list="suggested-ranks-list"
                            className="rounded-[14px] bg-surface-container-high border border-outline-variant px-3 py-1.5 text-[13px] text-on-surface focus:border-sage-green focus:outline-none"
                          />
                        </div>

                        <div className="flex items-center gap-4 sm:col-span-2 flex-wrap">
                          <label className="inline-flex items-center gap-2 text-[12px] text-on-surface cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editStatus === 'active'}
                              onChange={(e) => setEditStatus(e.target.checked ? 'active' : 'pending')}
                              className="rounded border-outline-variant bg-surface text-secondary focus:ring-0"
                            />
                            <span>Acceso activo al tablero y chat</span>
                          </label>

                          <label className="inline-flex items-center gap-2 text-[12px] text-sage-green cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editIsAdmin}
                              onChange={(e) => setEditIsAdmin(e.target.checked)}
                              className="rounded border-outline-variant bg-surface text-secondary focus:ring-0"
                            />
                            <span>Permisos de Coordinación General</span>
                          </label>
                        </div>

                        <div className="sm:col-span-2 flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingMemberId(null)}
                            className="px-3.5 py-1.5 rounded-full bg-surface-container-high text-[12px] text-soft-lilac"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleSaveMember(member)}
                            className="px-4 py-1.5 rounded-full bg-secondary text-on-secondary text-[12px] font-label font-medium hover:bg-primary-soft transition-colors disabled:opacity-60"
                          >
                            Guardar asignación
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: ADD PERSON MANUALLY (@sps.ed.cr) */}
          {isAdmin && activeTab === 'invite' && (
            <div className="flex flex-col gap-5">
              <form
                onSubmit={handleAddManualSubmit}
                className="rounded-[20px] bg-surface-container border border-outline-variant p-4 flex flex-col gap-3"
              >
                <p className="font-title text-[14px] font-medium">
                  Agregar integrante manualmente (cuenta Google {INSTITUTIONAL_DOMAIN})
                </p>
                <p className="text-[12px] text-soft-lilac">
                  La persona aparecerá de inmediato en el directorio para asignarle tareas y medallas. Cuando inicie sesión con su cuenta de Google institucional <strong className="text-on-surface">{INSTITUTIONAL_DOMAIN}</strong>, heredará automáticamente su rol y rango.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-label text-soft-lilac">Nombre completo</label>
                    <input
                      type="text"
                      required
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Ej. Prof. Ana Morales"
                      className="rounded-[14px] bg-surface-container-high border border-outline-variant px-3.5 py-2 text-[13px] text-on-surface focus:border-sage-green focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-label text-soft-lilac">
                      Correo institucional ({INSTITUTIONAL_DOMAIN})
                    </label>
                    <div className="flex items-center rounded-[14px] bg-surface-container-high border border-outline-variant focus-within:border-sage-green overflow-hidden">
                      <input
                        type="text"
                        required
                        value={newEmailInput}
                        onChange={(e) => setNewEmailInput(e.target.value)}
                        placeholder="usuario"
                        className="flex-1 min-w-0 bg-transparent px-3.5 py-2 text-[13px] text-on-surface focus:outline-none"
                      />
                      {!newEmailInput.includes('@') && (
                        <span className="pr-3 text-[12px] font-mono text-sage-green shrink-0">
                          {INSTITUTIONAL_DOMAIN}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-label text-soft-lilac">Rol</label>
                    <select
                      value={newRoleId}
                      onChange={(e) => {
                        setNewRoleId(e.target.value);
                        const found = roles.find((r) => r.id === e.target.value);
                        if (found) setNewRank(found.rank);
                      }}
                      className="rounded-[14px] bg-surface-container-high border border-outline-variant px-3.5 py-2 text-[13px] text-on-surface focus:border-sage-green focus:outline-none"
                    >
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-label text-soft-lilac">Rango</label>
                    <input
                      type="text"
                      required
                      value={newRank}
                      onChange={(e) => setNewRank(e.target.value)}
                      list="suggested-ranks-list"
                      className="rounded-[14px] bg-surface-container-high border border-outline-variant px-3.5 py-2 text-[13px] text-on-surface focus:border-sage-green focus:outline-none"
                    />
                  </div>
                </div>

                {/* Optional initial avatar */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Avatar
                    name={newName || 'Nuevo'}
                    photoURL={newPhotoURL}
                    sizeClass="w-10 h-10"
                    borderClass="border border-soft-lilac"
                  />
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-high border border-outline-variant text-[12px] font-label text-soft-lilac hover:text-on-surface">
                    <span className="material-symbols-outlined text-[15px]">photo_camera</span>
                    <span>{newPhotoURL ? 'Cambiar foto' : 'Foto opcional'}</span>
                    <input
                      ref={newMemberFileRef}
                      type="file"
                      accept="image/*"
                      onChange={handleNewMemberPhotoChange}
                      className="hidden"
                    />
                  </label>
                </div>

                <label className="inline-flex items-center gap-2 text-[12px] text-sage-green cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={newIsAdmin}
                    onChange={(e) => setNewIsAdmin(e.target.checked)}
                    className="rounded border-outline-variant bg-surface text-secondary focus:ring-0"
                  />
                  <span>Conceder permisos de Coordinación General (crear roles, medallas y tareas)</span>
                </label>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2 rounded-full bg-secondary text-on-secondary text-[13px] font-label font-medium hover:bg-primary-soft transition-colors disabled:opacity-60"
                  >
                    Agregar persona al equipo
                  </button>
                </div>
              </form>

              {invitations.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h3 className="font-label text-[12px] text-soft-lilac">
                    Correos {INSTITUTIONAL_DOMAIN} pre-autorizados ({invitations.length})
                  </h3>
                  {invitations.map((inv) => (
                    <div
                      key={inv.id}
                      className="rounded-[16px] bg-surface-container border border-outline-variant px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-title text-[13px] font-medium truncate">
                          {inv.displayName}
                        </p>
                        <p className="text-[11px] font-mono text-soft-lilac truncate">{inv.email}</p>
                        <p className="text-[11px] text-sage-green">
                          {inv.roleName} · {inv.rank}
                          {inv.isAdmin ? ' · Coordinación General' : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteInvitation(inv.email, inv.isAdmin)}
                        aria-label={`Eliminar pre-autorización de ${inv.displayName}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-surface-container-high text-soft-lilac hover:text-error transition-colors shrink-0"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CUSTOM ROLES & RANKS */}
          {isAdmin && activeTab === 'roles' && (
            <div className="flex flex-col gap-5">
              <form
                onSubmit={handleRoleSubmit}
                className="rounded-[20px] bg-surface-container border border-outline-variant p-4 flex flex-col gap-3"
              >
                <p className="font-title text-[14px] font-medium">Crear nuevo rol personalizado</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-label text-soft-lilac">Nombre del rol</label>
                    <input
                      type="text"
                      required
                      value={roleName}
                      onChange={(e) => setRoleName(e.target.value)}
                      placeholder="Ej. Comité Evaluación, Secretaría..."
                      className="rounded-[14px] bg-surface-container-high border border-outline-variant px-3.5 py-2 text-[13px] text-on-surface focus:border-sage-green focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-label text-soft-lilac">Rango asociado</label>
                    <input
                      type="text"
                      required
                      value={roleRank}
                      onChange={(e) => setRoleRank(e.target.value)}
                      list="suggested-ranks-list"
                      placeholder="Ej. Comité Académico"
                      className="rounded-[14px] bg-surface-container-high border border-outline-variant px-3.5 py-2 text-[13px] text-on-surface focus:border-sage-green focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-label text-soft-lilac">
                      Nivel jerárquico (1 = Dirección, 10 = Apoyo)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={roleLevel}
                      onChange={(e) => setRoleLevel(Number(e.target.value))}
                      className="rounded-[14px] bg-surface-container-high border border-outline-variant px-3.5 py-2 text-[13px] font-mono tabular-nums text-on-surface focus:border-sage-green focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-label text-soft-lilac">Descripción breve</label>
                    <input
                      type="text"
                      value={roleDesc}
                      onChange={(e) => setRoleDesc(e.target.value)}
                      placeholder="Responsabilidades principales..."
                      className="rounded-[14px] bg-surface-container-high border border-outline-variant px-3.5 py-2 text-[13px] text-on-surface focus:border-sage-green focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {ROLE_ICONS.map((item) => (
                      <button
                        key={item.icon}
                        type="button"
                        title={item.label}
                        onClick={() => setRoleIcon(item.icon)}
                        className={`w-8 h-8 rounded-full border inline-flex items-center justify-center transition-colors ${
                          roleIcon === item.icon
                            ? 'bg-primary-soft text-on-primary-soft border-primary-soft'
                            : 'bg-surface-container-high text-soft-lilac border-outline-variant'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[17px]">{item.icon}</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(['primary', 'secondary', 'lilac', 'deep'] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setRoleColor(c)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-label border ${
                          roleColor === c
                            ? 'bg-secondary text-on-secondary border-secondary'
                            : 'bg-surface-container-high text-soft-lilac border-outline-variant'
                        }`}
                      >
                        {c === 'primary'
                          ? 'Ciruela'
                          : c === 'secondary'
                            ? 'Salvia'
                            : c === 'lilac'
                              ? 'Lavanda'
                              : 'Malva'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2 rounded-full bg-primary text-on-primary text-[13px] font-label font-medium hover:bg-deep-purple transition-colors disabled:opacity-60"
                  >
                    Crear Rol
                  </button>
                </div>
              </form>

              {/* Existing roles list */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {roles.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-[18px] bg-surface-container border border-outline-variant p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-column-header text-on-column-header shrink-0">
                        <span className="material-symbols-outlined text-[18px]">{r.icon}</span>
                      </span>
                      <div className="min-w-0">
                        <p className="font-title text-[13px] font-medium text-on-surface truncate">
                          {r.name}
                        </p>
                        <p className="text-[11px] text-sage-green">
                          {r.rank} · Nivel {r.level}
                        </p>
                        <p className="text-[11px] text-soft-lilac mt-0.5 line-clamp-2">
                          {r.description}
                        </p>
                      </div>
                    </div>
                    {r.id !== 'directora_secundaria' && r.id !== 'co_coordinacion' && (
                      <button
                        type="button"
                        onClick={() => onDeleteRole(r.id)}
                        aria-label={`Eliminar rol ${r.name}`}
                        className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-surface-container-high text-soft-lilac hover:text-error shrink-0"
                      >
                        <span className="material-symbols-outlined text-[16px]">delete</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <datalist id="suggested-ranks-list">
            {SUGGESTED_RANKS.map((rank) => (
              <option key={rank} value={rank} />
            ))}
          </datalist>
        </div>
      </div>
    </div>
  );
}
