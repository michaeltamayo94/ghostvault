import { useState } from 'react';
import { X, Share2, Copy, CheckCircle, Flame, Clock, Users, AlertTriangle, ExternalLink } from 'lucide-react';
import { createShareLink } from '../../services/api.js';

const MAX_USES_OPTIONS = [
  { value: 1,  label: '1 utilisation', sub: 'Auto-détruit après' },
  { value: 3,  label: '3 utilisations' },
  { value: 5,  label: '5 utilisations' },
];

const EXPIRES_OPTIONS = [
  { value: 1,   label: '1 heure'   },
  { value: 24,  label: '24 heures' },
  { value: 168, label: '7 jours'   },
];

function formatExpiry(ts) {
  if (!ts) return '—';
  // ts peut être un timestamp Unix (secondes) ou une ISO string
  const d = typeof ts === 'number' ? new Date(ts * 1000) : new Date(ts);
  return d.toLocaleString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function ShareModal({ file, onClose, toast }) {
  const [maxUses,      setMaxUses]      = useState(1);
  const [expiresHours, setExpiresHours] = useState(24);
  const [loading,      setLoading]      = useState(false);
  const [result,       setResult]       = useState(null); // réponse API
  const [copied,       setCopied]       = useState(false);

  async function handleCreate() {
    setLoading(true);
    try {
      const data = await createShareLink(file.fileId, { maxUses, expiresHours });
      setResult(data);
    } catch (e) {
      toast('Erreur lors de la création du lien : ' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  function handleCopy() {
    const url = result.share_url ?? result.url ?? '';
    navigator.clipboard.writeText(url);
    setCopied(true);
    toast('Lien copié dans le presse-papier !', 'success');
    setTimeout(() => setCopied(false), 2500);
  }

  /* ── styles inline cohérents avec le thème ── */
  const S = {
    backdrop: {
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.72)',
      backdropFilter: 'blur(4px)', zIndex: 100,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      animation: 'fadeIn .2s ease',
    },
    modal: {
      background: '#0e0e1c', border: '1px solid rgba(255,255,255,0.07)',
      borderRadius: 16, width: '100%', maxWidth: 460,
      boxShadow: '0 8px 40px rgba(0,0,0,0.7)', animation: 'fadeUp .25s ease',
    },
    header: {
      display: 'flex', alignItems: 'center', gap: 10,
      padding: '18px 22px', borderBottom: '1px solid rgba(255,255,255,0.07)',
    },
    body:   { padding: '22px' },
    footer: {
      padding: '14px 22px', borderTop: '1px solid rgba(255,255,255,0.07)',
      display: 'flex', justifyContent: 'flex-end', gap: 10,
    },
    label: { fontSize: 12, fontWeight: 600, color: 'rgba(255,255,255,0.4)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.06em' },
    optionRow: { display: 'flex', gap: 8, marginBottom: 18 },
    chip: (active) => ({
      flex: 1, padding: '9px 4px', borderRadius: 8, cursor: 'pointer', textAlign: 'center',
      border: `1px solid ${active ? 'rgba(167,139,250,0.5)' : 'rgba(255,255,255,0.07)'}`,
      background: active ? 'rgba(124,58,237,0.14)' : '#14142a',
      color: active ? '#a78bfa' : 'rgba(255,255,255,0.45)',
      fontSize: 12, fontWeight: 600, transition: 'all .15s',
    }),
    chipSub: { fontSize: 10, color: 'rgba(255,255,255,0.25)', marginTop: 2 },
    resultBox: {
      background: '#14142a', border: '1px solid rgba(255,255,255,0.07)',
      borderRadius: 10, padding: '14px 16px', marginBottom: 16,
    },
    urlText: {
      fontSize: 12, color: '#a78bfa', wordBreak: 'break-all',
      fontFamily: 'monospace', lineHeight: 1.5,
    },
    metaGrid: {
      display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16,
    },
    metaCard: {
      background: '#14142a', border: '1px solid rgba(255,255,255,0.07)',
      borderRadius: 8, padding: '10px 12px',
    },
    metaLabel: { fontSize: 11, color: 'rgba(255,255,255,0.3)', marginBottom: 3 },
    metaValue: { fontSize: 13, fontWeight: 600, color: '#ededff' },
    btnPrimary: (disabled) => ({
      display: 'flex', alignItems: 'center', gap: 7,
      padding: '10px 20px', borderRadius: 9,
      background: disabled ? '#2a1a4e' : 'linear-gradient(135deg,#7c3aed,#6d28d9)',
      color: disabled ? 'rgba(255,255,255,0.3)' : '#fff',
      border: 'none', fontSize: 14, fontWeight: 600, cursor: disabled ? 'not-allowed' : 'pointer',
      boxShadow: disabled ? 'none' : '0 2px 12px rgba(124,58,237,0.4)',
      transition: 'all .2s',
    }),
    btnGhost: {
      display: 'flex', alignItems: 'center', gap: 7,
      padding: '10px 18px', borderRadius: 9,
      background: 'transparent', color: 'rgba(255,255,255,0.45)',
      border: '1px solid rgba(255,255,255,0.07)',
      fontSize: 14, fontWeight: 600, cursor: 'pointer', transition: 'all .15s',
    },
  };

  return (
    <div style={S.backdrop} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={S.modal}>

        {/* Header */}
        <div style={S.header}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(245,158,11,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Flame size={15} color="#f59e0b"/>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#ededff' }}>Créer un lien de partage</div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {file.name}
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.35)', cursor: 'pointer', padding: 6, borderRadius: 6, display: 'flex' }}>
            <X size={18}/>
          </button>
        </div>

        {/* Body */}
        <div style={S.body}>
          {!result ? (
            <>
              {/* Warning banner */}
              <div style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 8, padding: '10px 14px', fontSize: 12, color: '#f59e0b', marginBottom: 20, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 1 }}/>
                Le lien sera automatiquement détruit après le nombre d'utilisations défini.
              </div>

              {/* Utilisations */}
              <div style={S.label}><Users size={11} style={{ display: 'inline', marginRight: 5 }}/>Nombre d'utilisations</div>
              <div style={S.optionRow}>
                {MAX_USES_OPTIONS.map(o => (
                  <button key={o.value} style={S.chip(maxUses === o.value)} onClick={() => setMaxUses(o.value)}>
                    {o.label}
                    {o.sub && <div style={S.chipSub}>{o.sub}</div>}
                  </button>
                ))}
              </div>

              {/* Expiration */}
              <div style={S.label}><Clock size={11} style={{ display: 'inline', marginRight: 5 }}/>Expiration</div>
              <div style={S.optionRow}>
                {EXPIRES_OPTIONS.map(o => (
                  <button key={o.value} style={S.chip(expiresHours === o.value)} onClick={() => setExpiresHours(o.value)}>
                    {o.label}
                  </button>
                ))}
              </div>

              {/* Résumé */}
              <div style={{ background: '#14142a', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 8, padding: '10px 14px', fontSize: 12, color: 'rgba(255,255,255,0.4)', lineHeight: 1.6 }}>
                Lien valable <strong style={{ color: '#ededff' }}>{maxUses} fois</strong> pendant <strong style={{ color: '#ededff' }}>{EXPIRES_OPTIONS.find(o => o.value === expiresHours)?.label}</strong>.
                Après utilisation, le lien sera <strong style={{ color: '#f87171' }}>définitivement détruit</strong>.
              </div>
            </>
          ) : (
            <>
              {/* Succès */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 8, padding: '10px 14px', marginBottom: 18 }}>
                <CheckCircle size={14} color="#10b981"/>
                <span style={{ fontSize: 13, color: '#10b981', fontWeight: 600 }}>Lien créé avec succès</span>
              </div>

              {/* URL */}
              <div style={S.resultBox}>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', marginBottom: 8 }}>URL du lien sécurisé</div>
                <div style={S.urlText}>{result.share_url ?? result.url}</div>
              </div>

              {/* Méta */}
              <div style={S.metaGrid}>
                {[
                  ['Utilisations max', result.max_uses ?? maxUses],
                  ['Expire le', formatExpiry(result.expires_at)],
                  ['ID du lien', (result.link_id ?? '—').slice(0, 12) + '…'],
                  ['Statut', 'Actif'],
                ].map(([label, val]) => (
                  <div key={label} style={S.metaCard}>
                    <div style={S.metaLabel}>{label}</div>
                    <div style={S.metaValue}>{val}</div>
                  </div>
                ))}
              </div>

              {/* Message API si présent */}
              {result.message && (
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)', textAlign: 'center', marginTop: 4 }}>
                  {result.message}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div style={S.footer}>
          <button style={S.btnGhost} onClick={onClose}>
            {result ? 'Fermer' : 'Annuler'}
          </button>
          {!result ? (
            <button style={S.btnPrimary(loading)} disabled={loading} onClick={handleCreate}>
              {loading
                ? <><div className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }}/>Création...</>
                : <><Share2 size={14}/>Créer le lien</>}
            </button>
          ) : (
            <button style={S.btnPrimary(false)} onClick={handleCopy}>
              {copied ? <><CheckCircle size={14}/>Copié !</> : <><Copy size={14}/>Copier le lien</>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
