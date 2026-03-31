import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Shield, Download, Flame, AlertTriangle, CheckCircle, Clock } from 'lucide-react';
import { fetchShareLink } from '../services/api.js';

const S = {
  root: {
    minHeight: '100vh', background: '#07070f',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontFamily: "'Inter', -apple-system, sans-serif", padding: 24,
  },
  card: {
    background: '#0e0e1c', border: '1px solid rgba(255,255,255,0.07)',
    borderRadius: 20, width: '100%', maxWidth: 420,
    boxShadow: '0 8px 40px rgba(0,0,0,0.7)',
    overflow: 'hidden',
  },
  top: {
    padding: '32px 32px 24px', textAlign: 'center',
    borderBottom: '1px solid rgba(255,255,255,0.07)',
  },
  iconWrap: (color) => ({
    width: 72, height: 72, borderRadius: '50%',
    background: `rgba(${color},0.1)`,
    border: `1px solid rgba(${color},0.25)`,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    margin: '0 auto 16px',
  }),
  title: { fontSize: 20, fontWeight: 700, color: '#ededff', marginBottom: 6 },
  sub:   { fontSize: 14, color: 'rgba(255,255,255,0.4)', lineHeight: 1.5 },
  body:  { padding: '24px 32px 32px' },
  filebox: {
    background: '#14142a', border: '1px solid rgba(255,255,255,0.07)',
    borderRadius: 10, padding: '14px 16px', marginBottom: 20,
    display: 'flex', alignItems: 'center', gap: 12,
  },
  emoji: { fontSize: 28, flexShrink: 0 },
  filename: { fontSize: 14, fontWeight: 600, color: '#ededff', wordBreak: 'break-word' },
  uses: { fontSize: 12, color: 'rgba(255,255,255,0.35)', marginTop: 2 },
  btn: (variant) => ({
    width: '100%', padding: '13px', borderRadius: 10, border: 'none',
    fontSize: 14, fontWeight: 700, cursor: variant === 'disabled' ? 'not-allowed' : 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
    transition: 'all .2s',
    ...(variant === 'primary' && {
      background: 'linear-gradient(135deg,#7c3aed,#6d28d9)',
      color: '#fff', boxShadow: '0 2px 16px rgba(124,58,237,0.45)',
    }),
    ...(variant === 'ghost' && {
      background: '#14142a', color: 'rgba(255,255,255,0.45)',
      border: '1px solid rgba(255,255,255,0.07)',
    }),
    ...(variant === 'disabled' && {
      background: '#14142a', color: 'rgba(255,255,255,0.2)',
      border: '1px solid rgba(255,255,255,0.05)',
    }),
  }),
  branding: {
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
    padding: '16px', borderTop: '1px solid rgba(255,255,255,0.05)',
    fontSize: 12, color: 'rgba(255,255,255,0.2)',
  },
  spinner: {
    width: 16, height: 16, borderRadius: '50%',
    border: '2px solid rgba(255,255,255,0.2)',
    borderTopColor: '#fff',
    animation: 'spin .7s linear infinite',
  },
};

function getFileEmoji(name = '') {
  const ext = name.split('.').pop().toLowerCase();
  if (['jpg','jpeg','png','gif','webp','svg'].includes(ext)) return '🖼️';
  if (['mp4','mov','avi','webm'].includes(ext)) return '🎬';
  if (['mp3','wav','ogg','flac'].includes(ext)) return '🎵';
  if (ext === 'pdf') return '📕';
  if (['doc','docx'].includes(ext)) return '📝';
  if (['zip','rar','7z','tar'].includes(ext)) return '📦';
  return '📄';
}

/* ── états possibles ── */
const STATE = {
  LOADING:   'loading',
  READY:     'ready',       // fichier dispo, prêt à télécharger
  EXPIRED:   'expired',     // lien expiré ou épuisé
  DESTROYED: 'destroyed',   // uses_remaining === 0 après téléchargement
  ERROR:     'error',
};

export default function SharePage() {
  const { linkId }   = useParams();
  const [state,      setState]      = useState(STATE.LOADING);
  const [data,       setData]       = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [done,        setDone]       = useState(false);   // téléchargement lancé

  useEffect(() => {
    if (!linkId) { setState(STATE.ERROR); return; }
    resolve();
  }, [linkId]);

  async function resolve() {
    setState(STATE.LOADING);
    try {
      const { status, data: d } = await fetchShareLink(linkId);

      if (status === 404 || status === 410) {
        setState(STATE.EXPIRED); setData(d); return;
      }
      if (status === 403) {
        setState(STATE.DESTROYED); setData(d); return;
      }
      if (!d.download_url && !d.url) {
        // Lien détruit (uses épuisées) — l'API peut retourner 200 avec message
        if ((d.uses_remaining ?? 1) <= 0 || d.message?.includes('détruit')) {
          setState(STATE.DESTROYED); setData(d); return;
        }
        setState(STATE.ERROR); setData(d); return;
      }

      setState(STATE.READY);
      setData(d);
    } catch (e) {
      setState(STATE.ERROR);
      setData({ message: e.message });
    }
  }

  async function handleDownload() {
    if (!data) return;
    const url = data.download_url ?? data.url;
    if (!url) return;
    setDownloading(true);
    try {
      const a = document.createElement('a');
      a.href = url;
      a.download = data.filename || 'fichier';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setDone(true);
      // Après téléchargement, on re-vérifie si le lien est épuisé
      setTimeout(async () => {
        const { status, data: d2 } = await fetchShareLink(linkId);
        if (status === 404 || status === 410 || status === 403 || (d2.uses_remaining ?? 1) <= 0) {
          setState(STATE.DESTROYED);
          setData(d2);
        }
      }, 2000);
    } finally {
      setDownloading(false);
    }
  }

  /* ── RENDER ── */

  if (state === STATE.LOADING) return (
    <div style={S.root}>
      <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.35)' }}>
        <div style={{ ...S.spinner, margin: '0 auto 16px' }}/>
        <div style={{ fontSize: 14 }}>Vérification du lien…</div>
      </div>
    </div>
  );

  if (state === STATE.EXPIRED || state === STATE.DESTROYED) return (
    <div style={S.root}>
      <div style={S.card}>
        <div style={S.top}>
          <div style={S.iconWrap('239,68,68')}>
            <Flame size={30} color="#ef4444"/>
          </div>
          <div style={S.title}>
            {state === STATE.DESTROYED ? 'Lien détruit' : 'Lien expiré'}
          </div>
          <div style={S.sub}>
            {state === STATE.DESTROYED
              ? 'Ce lien a été utilisé le nombre de fois maximum et a été automatiquement détruit.'
              : 'Ce lien de partage a expiré ou n\'existe pas.'}
          </div>
        </div>
        <div style={S.body}>
          <button style={S.btn('disabled')} disabled>
            <Flame size={15}/>Lien auto-destructeur épuisé
          </button>
        </div>
        <div style={S.branding}>
          <Shield size={12}/> Protégé par GhostVault
        </div>
      </div>
    </div>
  );

  if (state === STATE.ERROR) return (
    <div style={S.root}>
      <div style={S.card}>
        <div style={S.top}>
          <div style={S.iconWrap('245,158,11')}>
            <AlertTriangle size={30} color="#f59e0b"/>
          </div>
          <div style={S.title}>Lien introuvable</div>
          <div style={S.sub}>Ce lien n'existe pas ou une erreur est survenue.</div>
        </div>
        <div style={S.body}>
          <button style={S.btn('ghost')} onClick={resolve}>Réessayer</button>
        </div>
        <div style={S.branding}>
          <Shield size={12}/> Protégé par GhostVault
        </div>
      </div>
    </div>
  );

  /* STATE.READY */
  const usesLeft = data.uses_remaining ?? '—';

  return (
    <div style={S.root}>
      <div style={S.card}>
        <div style={S.top}>
          <div style={S.iconWrap(done ? '16,185,129' : '124,58,237')}>
            {done
              ? <CheckCircle size={30} color="#10b981"/>
              : <Download   size={30} color="#a78bfa"/>}
          </div>
          <div style={S.title}>
            {done ? 'Téléchargement lancé !' : 'Fichier disponible'}
          </div>
          <div style={S.sub}>
            {done
              ? 'Votre fichier est en cours de téléchargement.'
              : 'Un fichier sécurisé a été partagé avec vous via GhostVault.'}
          </div>
        </div>

        <div style={S.body}>
          {/* Info fichier */}
          <div style={S.filebox}>
            <span style={S.emoji}>{getFileEmoji(data.filename || '')}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={S.filename}>{data.filename || 'Fichier sécurisé'}</div>
              <div style={S.uses}>
                {usesLeft !== '—'
                  ? `${usesLeft} utilisation${usesLeft > 1 ? 's' : ''} restante${usesLeft > 1 ? 's' : ''}`
                  : 'Lien à usage unique'}
              </div>
            </div>
          </div>

          {/* Avertissement usage unique */}
          {(usesLeft === 1 || usesLeft === '—') && !done && (
            <div style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 8, padding: '8px 12px', fontSize: 12, color: '#f59e0b', marginBottom: 16, display: 'flex', gap: 8, alignItems: 'center' }}>
              <Flame size={12} style={{ flexShrink: 0 }}/>
              Ce lien sera détruit après ce téléchargement.
            </div>
          )}

          {/* Bouton */}
          <button
            style={S.btn(downloading ? 'ghost' : 'primary')}
            disabled={downloading}
            onClick={handleDownload}
          >
            {downloading
              ? <><div style={S.spinner}/>Téléchargement…</>
              : done
                ? <><CheckCircle size={15}/>Télécharger à nouveau</>
                : <><Download size={15}/>Télécharger le fichier</>}
          </button>
        </div>

        <div style={S.branding}>
          <Shield size={12}/> Fichier chiffré et protégé par <strong style={{ color: 'rgba(167,139,250,0.6)', marginLeft: 3 }}>GhostVault</strong>
        </div>
      </div>
    </div>
  );
}
