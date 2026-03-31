import { useState } from 'react';
import { X, Users } from 'lucide-react';
import { createTeam } from '../../services/api.js';

export default function CreateTeamModal({ onClose, onCreated, toast }) {
  const [name,    setName]    = useState('');
  const [loading, setLoading] = useState(false);

  async function handleCreate() {
    const trimmed = name.trim();
    if (!trimmed) return;
    setLoading(true);
    try {
      const data = await createTeam(trimmed);
      toast(`Équipe « ${data.team_name} » créée !`, 'success');
      onCreated(data);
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
            <Users size={16} color="#a78bfa"/>
          </div>
          <span style={{ fontWeight: 700, fontSize: 15, color: '#ededff' }}>
            Créer une équipe
          </span>
          <button style={closeBtn} onClick={onClose}><X size={17}/></button>
        </div>

        {/* Body */}
        <div style={{ padding: '22px' }}>
          <label style={fieldLabel}>Nom de l'équipe</label>
          <input
            style={input}
            autoFocus
            value={name}
            onChange={e => setName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && name.trim() && handleCreate()}
            placeholder="Ex : Cabinet Dupont, Équipe Dev…"
            maxLength={60}
          />
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.25)', marginTop: 6 }}>
            Vous serez automatiquement administrateur de cette équipe.
          </div>
        </div>

        {/* Footer */}
        <div style={footer}>
          <button style={btnGhost} onClick={onClose}>Annuler</button>
          <button style={btnPrimary(loading || !name.trim())} disabled={loading || !name.trim()} onClick={handleCreate}>
            {loading
              ? <><div style={spinner}/>Création…</>
              : <><Users size={14}/>Créer l'équipe</>}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── styles ── */
const backdrop = {
  position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.72)',
  backdropFilter: 'blur(4px)', zIndex: 110,
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  animation: 'fadeIn .2s ease',
};
const modal = {
  background: '#0e0e1c', border: '1px solid rgba(255,255,255,0.07)',
  borderRadius: 16, width: '100%', maxWidth: 400,
  boxShadow: '0 8px 40px rgba(0,0,0,0.7)', animation: 'fadeUp .25s ease',
};
const header = {
  display: 'flex', alignItems: 'center', gap: 10,
  padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.07)',
};
const iconWrap = {
  width: 32, height: 32, borderRadius: 8,
  background: 'rgba(124,58,237,0.14)', flexShrink: 0,
  display: 'flex', alignItems: 'center', justifyContent: 'center',
};
const closeBtn = {
  marginLeft: 'auto', background: 'none', border: 'none',
  color: 'rgba(255,255,255,0.35)', cursor: 'pointer', padding: 6,
  borderRadius: 6, display: 'flex',
};
const footer = {
  padding: '14px 22px', borderTop: '1px solid rgba(255,255,255,0.07)',
  display: 'flex', justifyContent: 'flex-end', gap: 10,
};
const fieldLabel = {
  display: 'block', fontSize: 12, fontWeight: 600,
  color: 'rgba(255,255,255,0.4)', marginBottom: 8,
  textTransform: 'uppercase', letterSpacing: '.06em',
};
const input = {
  width: '100%', padding: '10px 14px', borderRadius: 9,
  background: '#14142a', border: '1px solid rgba(255,255,255,0.09)',
  color: '#ededff', fontSize: 14, outline: 'none',
  transition: 'border-color .2s',
};
const btnPrimary = disabled => ({
  display: 'flex', alignItems: 'center', gap: 7,
  padding: '9px 18px', borderRadius: 9, border: 'none', cursor: disabled ? 'not-allowed' : 'pointer',
  background: disabled ? '#1e1a38' : 'linear-gradient(135deg,#7c3aed,#6d28d9)',
  color: disabled ? 'rgba(255,255,255,0.25)' : '#fff',
  fontSize: 13, fontWeight: 700,
  boxShadow: disabled ? 'none' : '0 2px 12px rgba(124,58,237,0.4)',
  transition: 'all .2s',
});
const btnGhost = {
  padding: '9px 16px', borderRadius: 9, border: '1px solid rgba(255,255,255,0.07)',
  background: 'transparent', color: 'rgba(255,255,255,0.4)',
  fontSize: 13, fontWeight: 600, cursor: 'pointer',
};
const spinner = {
  width: 13, height: 13, borderRadius: '50%',
  border: '2px solid rgba(255,255,255,0.2)', borderTopColor: '#fff',
  animation: 'spin .7s linear infinite', display: 'inline-block',
};
