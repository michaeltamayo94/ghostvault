import { useState } from 'react';
import { X, UserPlus, Crown, Edit3, Eye } from 'lucide-react';
import { inviteTeamMember } from '../../services/api.js';
import { ROLES, RoleBadge } from './teamUtils.jsx';

const ROLE_OPTIONS = [
  { value: 'admin',       label: 'Admin',        desc: 'Gérer l\'équipe, inviter des membres, tout faire', icon: <Crown size={13}/> },
  { value: 'contributor', label: 'Contributeur',  desc: 'Uploader et télécharger des fichiers',             icon: <Edit3 size={13}/> },
  { value: 'reader',      label: 'Lecteur',        desc: 'Consulter et télécharger uniquement',             icon: <Eye size={13}/>   },
];

export default function InviteModal({ team, onClose, toast }) {
  const [email,   setEmail]   = useState('');
  const [role,    setRole]    = useState('contributor');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(null);

  async function handleInvite() {
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes('@')) return;
    setLoading(true);
    try {
      const data = await inviteTeamMember(team.team_id, trimmed, role);
      setSuccess(data);
      toast(`${trimmed} invité en tant que ${ROLES[role]?.label}`, 'success');
    } catch (e) {
      toast('Erreur : ' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={backdrop} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={modal}>
        {/* Header */}
        <div style={header}>
          <div style={iconWrap}>
            <UserPlus size={15} color="#60a5fa"/>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#ededff' }}>Inviter un membre</div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {team.team_name}
            </div>
          </div>
          <button style={closeBtn} onClick={onClose}><X size={17}/></button>
        </div>

        <div style={{ padding: '22px' }}>
          {!success ? (
            <>
              {/* Email */}
              <div style={{ marginBottom: 18 }}>
                <label style={fieldLabel}>Adresse email</label>
                <input
                  style={input}
                  autoFocus type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && email.includes('@') && handleInvite()}
                  placeholder="collaborateur@exemple.com"
                />
              </div>

              {/* Rôle */}
              <label style={fieldLabel}>Rôle</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {ROLE_OPTIONS.map(opt => {
                  const r      = ROLES[opt.value];
                  const active = role === opt.value;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => setRole(opt.value)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 12,
                        padding: '10px 14px', borderRadius: 9, cursor: 'pointer',
                        background: active ? `${r.bg}` : '#14142a',
                        border: `1px solid ${active ? r.border : 'rgba(255,255,255,0.07)'}`,
                        transition: 'all .15s', textAlign: 'left',
                      }}
                    >
                      <span style={{ color: r.color, flexShrink: 0 }}>{opt.icon}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: active ? r.color : '#ededff', marginBottom: 2 }}>
                          {opt.label}
                        </div>
                        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {opt.desc}
                        </div>
                      </div>
                      {active && (
                        <div style={{ width: 18, height: 18, borderRadius: '50%', background: r.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                            <path d="M1 4L3.5 6.5L9 1" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            /* Succès */
            <div style={{ textAlign: 'center', padding: '12px 0' }}>
              <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                <UserPlus size={24} color="#10b981"/>
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#ededff', marginBottom: 6 }}>Invitation envoyée !</div>
              <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', marginBottom: 16 }}>
                <strong style={{ color: '#ededff' }}>{success.email}</strong> a été ajouté
              </div>
              <RoleBadge role={success.role}/>
            </div>
          )}
        </div>

        <div style={footer}>
          <button style={btnGhost} onClick={onClose}>{success ? 'Fermer' : 'Annuler'}</button>
          {!success && (
            <button
              style={btnPrimary(loading || !email.includes('@'))}
              disabled={loading || !email.includes('@')}
              onClick={handleInvite}
            >
              {loading
                ? <><div style={spinner}/>Invitation…</>
                : <><UserPlus size={13}/>Inviter</>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── styles ── */
const backdrop = { position:'fixed',inset:0,background:'rgba(0,0,0,0.72)',backdropFilter:'blur(4px)',zIndex:110,display:'flex',alignItems:'center',justifyContent:'center',animation:'fadeIn .2s ease' };
const modal    = { background:'#0e0e1c',border:'1px solid rgba(255,255,255,0.07)',borderRadius:16,width:'100%',maxWidth:420,boxShadow:'0 8px 40px rgba(0,0,0,0.7)',animation:'fadeUp .25s ease' };
const header   = { display:'flex',alignItems:'center',gap:10,padding:'16px 20px',borderBottom:'1px solid rgba(255,255,255,0.07)' };
const iconWrap = { width:32,height:32,borderRadius:8,background:'rgba(59,130,246,0.12)',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center' };
const closeBtn = { marginLeft:'auto',background:'none',border:'none',color:'rgba(255,255,255,0.35)',cursor:'pointer',padding:6,borderRadius:6,display:'flex' };
const footer   = { padding:'14px 22px',borderTop:'1px solid rgba(255,255,255,0.07)',display:'flex',justifyContent:'flex-end',gap:10 };
const fieldLabel = { display:'block',fontSize:12,fontWeight:600,color:'rgba(255,255,255,0.4)',marginBottom:8,textTransform:'uppercase',letterSpacing:'.06em' };
const input    = { width:'100%',padding:'10px 14px',borderRadius:9,background:'#14142a',border:'1px solid rgba(255,255,255,0.09)',color:'#ededff',fontSize:14,outline:'none' };
const btnPrimary = d => ({ display:'flex',alignItems:'center',gap:7,padding:'9px 18px',borderRadius:9,border:'none',cursor:d?'not-allowed':'pointer',background:d?'#1e1a38':'linear-gradient(135deg,#7c3aed,#6d28d9)',color:d?'rgba(255,255,255,0.25)':'#fff',fontSize:13,fontWeight:700,boxShadow:d?'none':'0 2px 12px rgba(124,58,237,0.4)',transition:'all .2s' });
const btnGhost = { padding:'9px 16px',borderRadius:9,border:'1px solid rgba(255,255,255,0.07)',background:'transparent',color:'rgba(255,255,255,0.4)',fontSize:13,fontWeight:600,cursor:'pointer' };
const spinner  = { width:13,height:13,borderRadius:'50%',border:'2px solid rgba(255,255,255,0.2)',borderTopColor:'#fff',animation:'spin .7s linear infinite',display:'inline-block' };
