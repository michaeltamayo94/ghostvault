export const ROLES = {
  admin:       { label: 'Admin',        color: '#a78bfa', bg: 'rgba(124,58,237,0.18)',  border: 'rgba(124,58,237,0.35)' },
  contributor: { label: 'Contributeur', color: '#60a5fa', bg: 'rgba(59,130,246,0.15)',  border: 'rgba(59,130,246,0.3)'  },
  reader:      { label: 'Lecteur',      color: '#94a3b8', bg: 'rgba(148,163,184,0.12)', border: 'rgba(148,163,184,0.25)'},
};

export function RoleBadge({ role, style = {} }) {
  const r = ROLES[role] ?? ROLES.reader;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center',
      fontSize: 11, fontWeight: 700, letterSpacing: '.04em',
      padding: '2px 9px', borderRadius: 99,
      color: r.color, background: r.bg, border: `1px solid ${r.border}`,
      ...style,
    }}>
      {r.label}
    </span>
  );
}

export function formatSize(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024)        return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1024 / 1024).toFixed(2) + ' MB';
}

export function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

/* Stockage local des équipes rejointes / créées */
const TEAMS_KEY = uid => `gv_teams_list_${uid}`;

export function saveTeamLocal(userId, team) {
  const key  = TEAMS_KEY(userId);
  const prev = JSON.parse(localStorage.getItem(key) || '[]');
  const updated = prev.find(t => t.team_id === team.team_id)
    ? prev.map(t => t.team_id === team.team_id ? { ...t, ...team } : t)
    : [team, ...prev];
  localStorage.setItem(key, JSON.stringify(updated));
  return updated;
}

export function getLocalTeams(userId) {
  return JSON.parse(localStorage.getItem(TEAMS_KEY(userId)) || '[]');
}
