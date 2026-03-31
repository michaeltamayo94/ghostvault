import { useState, useEffect } from 'react';
import { Users, Plus, Crown, ChevronRight, RefreshCw } from 'lucide-react';
import { RoleBadge, saveTeamLocal, getLocalTeams } from './teamUtils.jsx';
import CreateTeamModal from './CreateTeamModal.jsx';
import TeamFilesView  from './TeamFilesView.jsx';

/* ── Team card in the list ── */
function TeamCard({ team, onClick }) {
  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 14,
        padding: '16px 18px', borderRadius: 12,
        background: '#0e0e1c', border: '1px solid rgba(255,255,255,0.07)',
        cursor: 'pointer', transition: 'all .18s',
      }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(167,139,250,0.35)'; e.currentTarget.style.background = 'rgba(124,58,237,0.04)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.07)'; e.currentTarget.style.background = '#0e0e1c'; }}
    >
      {/* Avatar lettre */}
      <div style={{
        width: 44, height: 44, borderRadius: 12, flexShrink: 0,
        background: 'linear-gradient(135deg,rgba(124,58,237,0.4),rgba(109,40,217,0.3))',
        border: '1px solid rgba(124,58,237,0.3)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 18, fontWeight: 800, color: '#a78bfa',
      }}>
        {team.team_name?.[0]?.toUpperCase() ?? '?'}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: '#ededff', marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {team.team_name}
        </div>
        <RoleBadge role={team.role ?? 'reader'}/>
      </div>

      <ChevronRight size={16} color="rgba(255,255,255,0.25)"/>
    </div>
  );
}

/* ══ TEAMS PAGE ══ */
export default function TeamsPage({ userId, toast }) {
  const [teams,       setTeams]       = useState(() => getLocalTeams(userId));
  const [activeTeam,  setActiveTeam]  = useState(null);   // team object | null
  const [showCreate,  setShowCreate]  = useState(false);

  // Re-sync si userId change
  useEffect(() => {
    setTeams(getLocalTeams(userId));
    setActiveTeam(null);
  }, [userId]);

  function handleTeamCreated(data) {
    const team = {
      team_id:   data.team_id,
      team_name: data.team_name,
      role:      data.role ?? 'admin',
      storage_prefix: data.storage_prefix,
    };
    const updated = saveTeamLocal(userId, team);
    setTeams(updated);
    setShowCreate(false);
    setActiveTeam(team);         // ouvre directement la vue fichiers
  }

  /* Vue fichiers d'une équipe */
  if (activeTeam) {
    return (
      <TeamFilesView
        team={activeTeam}
        onBack={() => setActiveTeam(null)}
        toast={toast}
      />
    );
  }

  /* Liste des équipes */
  return (
    <div style={{ height: '100%' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28 }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: '#ededff', margin: 0, marginBottom: 4 }}>Mes équipes</h2>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.35)', margin: 0 }}>
            {teams.length} équipe{teams.length > 1 ? 's' : ''}
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          style={{
            marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8,
            padding: '9px 18px', borderRadius: 10, border: 'none', cursor: 'pointer',
            background: 'linear-gradient(135deg,#7c3aed,#6d28d9)',
            color: '#fff', fontSize: 13, fontWeight: 700,
            boxShadow: '0 2px 12px rgba(124,58,237,0.4)',
          }}
        >
          <Plus size={14}/>Créer une équipe
        </button>
      </div>

      {/* Empty state */}
      {teams.length === 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '80px 24px', textAlign: 'center' }}>
          <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
            <Users size={36} color="rgba(167,139,250,0.5)"/>
          </div>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#ededff', marginBottom: 8 }}>Aucune équipe</div>
          <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.35)', marginBottom: 28, maxWidth: 340, lineHeight: 1.6 }}>
            Créez un espace partagé pour collaborer sur des fichiers sécurisés avec votre équipe.
          </div>
          <button
            onClick={() => setShowCreate(true)}
            style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '11px 22px', borderRadius: 10, border: 'none', cursor: 'pointer', background: 'linear-gradient(135deg,#7c3aed,#6d28d9)', color: '#fff', fontSize: 14, fontWeight: 700, boxShadow: '0 2px 16px rgba(124,58,237,0.45)' }}
          >
            <Plus size={15}/>Créer ma première équipe
          </button>
        </div>
      )}

      {/* Team list */}
      {teams.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {teams.map(team => (
            <TeamCard key={team.team_id} team={team} onClick={() => setActiveTeam(team)}/>
          ))}
        </div>
      )}

      {showCreate && (
        <CreateTeamModal
          onClose={() => setShowCreate(false)}
          onCreated={handleTeamCreated}
          toast={toast}
        />
      )}
    </div>
  );
}
