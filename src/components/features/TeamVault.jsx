import { useState, useEffect } from 'react';
import { Users, Plus, X, Crown, Shield, Eye, Edit, Trash2, UserPlus, Copy, CheckCircle } from 'lucide-react';

const TEAMS_KEY = (uid) => `gv_teams_${uid}`;
const COLORS = ['#7c3aed','#2563eb','#059669','#d97706','#dc2626','#db2777','#0891b2'];
const ROLES  = [
  { value:'owner',  label:'Propriétaire', icon:<Crown size={12}/>, color:'var(--amber)' },
  { value:'admin',  label:'Admin',        icon:<Shield size={12}/>, color:'var(--accent-lt)' },
  { value:'editor', label:'Éditeur',      icon:<Edit size={12}/>,  color:'var(--blue)' },
  { value:'viewer', label:'Lecteur',      icon:<Eye size={12}/>,   color:'var(--text-sub)' },
];

function uid() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }
function roleInfo(r) { return ROLES.find(x => x.value === r) || ROLES[3]; }

export default function TeamVault({ userId, userEmail, toast }) {
  const [teams,       setTeams]       = useState([]);
  const [activeTeam,  setActiveTeam]  = useState(null);
  const [showCreate,  setShowCreate]  = useState(false);
  const [showInvite,  setShowInvite]  = useState(false);
  const [teamName,    setTeamName]    = useState('');
  const [teamColor,   setTeamColor]   = useState(COLORS[0]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole,  setInviteRole]  = useState('viewer');
  const [copied,      setCopied]      = useState(null);

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem(TEAMS_KEY(userId)) || '[]');
    setTeams(saved);
    if (saved.length > 0 && !activeTeam) setActiveTeam(saved[0].id);
  }, [userId]);

  function save(updated) {
    setTeams(updated);
    localStorage.setItem(TEAMS_KEY(userId), JSON.stringify(updated));
  }

  function createTeam() {
    if (!teamName.trim()) return;
    const team = {
      id: uid(), name: teamName.trim(), color: teamColor,
      createdAt: new Date().toISOString(),
      members: [{ email: userEmail, role: 'owner', joinedAt: new Date().toISOString() }],
      sharedFiles: [],
      inviteCode: uid().slice(0,8).toUpperCase(),
    };
    const updated = [...teams, team];
    save(updated);
    setActiveTeam(team.id);
    setShowCreate(false);
    setTeamName('');
    toast(`Équipe « ${team.name} » créée ✓`, 'success');
  }

  function inviteMember() {
    if (!inviteEmail.trim()) return;
    const updated = teams.map(t => {
      if (t.id !== activeTeam) return t;
      if (t.members.find(m => m.email === inviteEmail)) {
        toast('Ce membre est déjà dans l\'équipe.', 'error'); return t;
      }
      return { ...t, members: [...t.members, { email: inviteEmail, role: inviteRole, joinedAt: new Date().toISOString(), pending: true }] };
    });
    save(updated);
    setInviteEmail('');
    setShowInvite(false);
    toast(`Invitation envoyée à ${inviteEmail}`, 'success');
  }

  function removeMember(teamId, email) {
    if (email === userEmail) { toast("Vous ne pouvez pas vous supprimer.", 'error'); return; }
    const updated = teams.map(t => t.id !== teamId ? t : { ...t, members: t.members.filter(m => m.email !== email) });
    save(updated);
  }

  function changeMemberRole(teamId, email, newRole) {
    const updated = teams.map(t => t.id !== teamId ? t : {
      ...t, members: t.members.map(m => m.email === email ? { ...m, role: newRole } : m),
    });
    save(updated);
  }

  function deleteTeam(id) {
    if (!confirm('Supprimer cette équipe ?')) return;
    const updated = teams.filter(t => t.id !== id);
    save(updated);
    setActiveTeam(updated[0]?.id || null);
    toast('Équipe supprimée.', 'info');
  }

  function copyInviteCode(code) {
    navigator.clipboard.writeText(code);
    setCopied(code);
    setTimeout(() => setCopied(null), 2000);
  }

  const current = teams.find(t => t.id === activeTeam);
  const myRole  = current?.members.find(m => m.email === userEmail)?.role;
  const canManage = myRole === 'owner' || myRole === 'admin';

  const inputStyle = { width:'100%', padding:'9px 12px', background:'var(--bg-overlay)', border:'1px solid var(--border)', borderRadius:'var(--radius)', color:'var(--text)', fontSize:14, outline:'none' };
  const selectStyle = { ...inputStyle };

  return (
    <div style={{height:'100%',display:'flex',gap:20}}>
      {/* Sidebar teams */}
      <div style={{width:220,flexShrink:0,display:'flex',flexDirection:'column',gap:6}}>
        <div style={{fontSize:13,fontWeight:600,color:'var(--text-muted)',textTransform:'uppercase',letterSpacing:'.06em',marginBottom:6}}>Mes équipes</div>
        {teams.map(t => (
          <button key={t.id}
            className={`folder-item${activeTeam===t.id?' active':''}`}
            onClick={()=>setActiveTeam(t.id)}
            style={{paddingRight:8}}>
            <div style={{width:10,height:10,borderRadius:'50%',background:t.color,flexShrink:0}}/>
            <span style={{flex:1,textAlign:'left',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{t.name}</span>
            <span style={{fontSize:11,color:'var(--text-muted)'}}>{t.members.length}</span>
          </button>
        ))}
        <button
          className="folder-item"
          style={{borderStyle:'dashed',color:'var(--text-muted)',border:'1px dashed var(--border)',borderRadius:8,marginTop:4}}
          onClick={()=>setShowCreate(true)}>
          <Plus size={13}/>Nouvelle équipe
        </button>
      </div>

      {/* Main content */}
      <div style={{flex:1,overflow:'auto'}}>
        {!current ? (
          <div className="empty-state">
            <div className="empty-icon"><Users size={64}/></div>
            <div className="empty-title">Aucune équipe</div>
            <div className="empty-sub">Créez une équipe pour collaborer sur des fichiers.</div>
            <button className="btn-upload" onClick={()=>setShowCreate(true)}><Plus size={14}/>Créer une équipe</button>
          </div>
        ) : (
          <>
            {/* Team header */}
            <div style={{display:'flex',alignItems:'flex-start',gap:14,marginBottom:24,background:'var(--bg-overlay)',borderRadius:'var(--radius-lg)',padding:20,border:'1px solid var(--border)'}}>
              <div style={{width:48,height:48,borderRadius:12,background:current.color,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,fontSize:22,fontWeight:700,color:'#fff'}}>
                {current.name[0].toUpperCase()}
              </div>
              <div style={{flex:1}}>
                <div style={{fontSize:18,fontWeight:700,marginBottom:4}}>{current.name}</div>
                <div style={{fontSize:12,color:'var(--text-muted)'}}>
                  {current.members.length} membre{current.members.length>1?'s':''} · Créé le {new Date(current.createdAt).toLocaleDateString('fr-FR')}
                </div>
                <div style={{display:'flex',alignItems:'center',gap:8,marginTop:8}}>
                  <span style={{fontSize:11,color:'var(--text-muted)'}}>Code d'invitation :</span>
                  <code style={{fontSize:12,fontWeight:700,color:'var(--accent-lt)',background:'var(--bg-elevated)',padding:'2px 8px',borderRadius:6}}>{current.inviteCode}</code>
                  <button className="btn-icon" style={{padding:4}} onClick={()=>copyInviteCode(current.inviteCode)}>
                    {copied===current.inviteCode ? <CheckCircle size={13} color="var(--green)"/> : <Copy size={13}/>}
                  </button>
                </div>
              </div>
              <div style={{display:'flex',gap:6}}>
                {canManage && (
                  <button className="btn btn-ghost btn-sm" onClick={()=>setShowInvite(true)}>
                    <UserPlus size={13}/>Inviter
                  </button>
                )}
                {myRole === 'owner' && (
                  <button className="btn-icon" style={{color:'var(--red)'}} onClick={()=>deleteTeam(current.id)}>
                    <Trash2 size={15}/>
                  </button>
                )}
              </div>
            </div>

            {/* Members table */}
            <div style={{fontSize:13,fontWeight:600,color:'var(--text-sub)',textTransform:'uppercase',letterSpacing:'.06em',marginBottom:12}}>Membres</div>
            <div style={{display:'flex',flexDirection:'column',gap:6,marginBottom:24}}>
              {current.members.map(m => {
                const ri = roleInfo(m.role);
                return (
                  <div key={m.email} style={{display:'flex',alignItems:'center',gap:12,background:'var(--bg-surface)',border:'1px solid var(--border)',borderRadius:'var(--radius)',padding:'10px 14px'}}>
                    <div style={{width:32,height:32,borderRadius:8,background:'var(--bg-elevated)',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,fontSize:13,flexShrink:0}}>
                      {m.email[0].toUpperCase()}
                    </div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontSize:13,fontWeight:600,display:'flex',alignItems:'center',gap:8}}>
                        {m.email}
                        {m.email === userEmail && <span style={{fontSize:10,background:'var(--bg-elevated)',color:'var(--text-muted)',padding:'1px 6px',borderRadius:99}}>vous</span>}
                        {m.pending && <span style={{fontSize:10,background:'var(--amber-bg)',color:'var(--amber)',padding:'1px 6px',borderRadius:99}}>En attente</span>}
                      </div>
                      <div style={{fontSize:11,color:'var(--text-muted)'}}>Rejoint le {new Date(m.joinedAt).toLocaleDateString('fr-FR')}</div>
                    </div>
                    <span style={{display:'inline-flex',alignItems:'center',gap:4,fontSize:11,fontWeight:600,color:ri.color,background:`${ri.color}18`,padding:'3px 8px',borderRadius:99}}>
                      {ri.icon}{ri.label}
                    </span>
                    {canManage && m.email !== userEmail && (
                      <>
                        <select
                          value={m.role}
                          onChange={e=>changeMemberRole(current.id, m.email, e.target.value)}
                          style={{background:'var(--bg-elevated)',border:'1px solid var(--border)',borderRadius:6,color:'var(--text)',fontSize:12,padding:'4px 8px',outline:'none'}}>
                          {ROLES.filter(r=>r.value!=='owner').map(r=><option key={r.value} value={r.value}>{r.label}</option>)}
                        </select>
                        <button className="btn-icon" style={{color:'var(--red)'}} onClick={()=>removeMember(current.id, m.email)}>
                          <X size={14}/>
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Create team modal */}
      {showCreate && (
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setShowCreate(false)}>
          <div className="modal modal-sm">
            <div className="modal-header">
              <span className="modal-title">Créer une équipe</span>
              <button className="btn-icon" onClick={()=>setShowCreate(false)}><X size={18}/></button>
            </div>
            <div className="modal-body">
              <div className="field">
                <label>Nom de l'équipe</label>
                <input style={inputStyle} value={teamName} onChange={e=>setTeamName(e.target.value)} placeholder="Ex: Équipe Finance, Dev..."
                  autoFocus onKeyDown={e=>e.key==='Enter'&&createTeam()}/>
              </div>
              <div className="field">
                <label>Couleur</label>
                <div className="color-picker">
                  {COLORS.map(c=><div key={c} className={`color-opt${teamColor===c?' selected':''}`} style={{background:c}} onClick={()=>setTeamColor(c)}/>)}
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost btn-sm" onClick={()=>setShowCreate(false)}>Annuler</button>
              <button className="btn btn-primary btn-sm" style={{width:'auto'}} disabled={!teamName} onClick={createTeam}>
                <Plus size={13}/>Créer l'équipe
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invite modal */}
      {showInvite && (
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setShowInvite(false)}>
          <div className="modal modal-sm">
            <div className="modal-header">
              <span className="modal-title">Inviter un membre</span>
              <button className="btn-icon" onClick={()=>setShowInvite(false)}><X size={18}/></button>
            </div>
            <div className="modal-body">
              <div className="field">
                <label>Adresse email</label>
                <input style={inputStyle} type="email" value={inviteEmail} onChange={e=>setInviteEmail(e.target.value)}
                  placeholder="collegue@exemple.com" autoFocus onKeyDown={e=>e.key==='Enter'&&inviteMember()}/>
              </div>
              <div className="field">
                <label>Rôle</label>
                <select style={selectStyle} value={inviteRole} onChange={e=>setInviteRole(e.target.value)}>
                  {ROLES.filter(r=>r.value!=='owner').map(r=><option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost btn-sm" onClick={()=>setShowInvite(false)}>Annuler</button>
              <button className="btn btn-primary btn-sm" style={{width:'auto'}} disabled={!inviteEmail} onClick={inviteMember}>
                <UserPlus size={13}/>Inviter
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
