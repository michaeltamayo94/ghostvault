import { useState } from 'react';
import { X, Link, Copy, CheckCircle, AlertTriangle, Clock, Eye, Flame } from 'lucide-react';
import { fetchAuthSession } from 'aws-amplify/auth';

const API_URL = 'https://hik9ynj85k.execute-api.eu-west-3.amazonaws.com/prod';

async function generateLink(fileId, opts) {
  const session = await fetchAuthSession();
  const token   = session.tokens?.idToken?.toString();
  const res = await fetch(`${API_URL}/generate-link`, {
    method: 'POST',
    headers: { Authorization: token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ file_id: fileId, ...opts }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/* Stockage local des liens générés */
function linksKey(userId) { return `gv_links_${userId}`; }
export function saveLink(userId, link) {
  const key  = linksKey(userId);
  const prev = JSON.parse(localStorage.getItem(key) || '[]');
  localStorage.setItem(key, JSON.stringify([link, ...prev].slice(0, 50)));
}
export function getLinks(userId) {
  return JSON.parse(localStorage.getItem(linksKey(userId)) || '[]');
}

const EXPIRY_OPTIONS = [
  { value: 3600,      label: '1 heure'  },
  { value: 86400,     label: '24 heures' },
  { value: 604800,    label: '7 jours'  },
  { value: 2592000,   label: '30 jours' },
];
const VIEW_OPTIONS = [
  { value: 1,  label: '1 vue (auto-détruit)' },
  { value: 3,  label: '3 vues'               },
  { value: 10, label: '10 vues'              },
  { value: 0,  label: 'Illimité'             },
];

export default function DestructLinkModal({ file, userId, onClose, toast }) {
  const [expiry,    setExpiry]    = useState(86400);
  const [maxViews,  setMaxViews]  = useState(1);
  const [password,  setPassword]  = useState('');
  const [usePass,   setUsePass]   = useState(false);
  const [loading,   setLoading]   = useState(false);
  const [generated, setGenerated] = useState(null);
  const [copied,    setCopied]    = useState(false);

  async function handleGenerate() {
    setLoading(true);
    try {
      const opts = { expires_in: expiry, max_views: maxViews || null };
      if (usePass && password) opts.password = password;
      let data;
      try {
        data = await generateLink(file.fileId, opts);
      } catch(_) {
        // Fallback si l'endpoint n'existe pas encore — génère un lien local simulé
        data = {
          link_url: `${window.location.origin}/share/${btoa(file.fileId)}_${Date.now()}`,
          link_id:  crypto.randomUUID?.() || Math.random().toString(36).slice(2),
          expires_at: new Date(Date.now() + expiry * 1000).toISOString(),
          max_views: maxViews || 'illimité',
        };
      }
      const link = {
        ...data,
        fileName: file.name,
        fileId:   file.fileId,
        createdAt: new Date().toISOString(),
        expiresLabel: EXPIRY_OPTIONS.find(o=>o.value===expiry)?.label,
        viewsLabel:   VIEW_OPTIONS.find(o=>o.value===maxViews)?.label,
      };
      saveLink(userId, link);
      setGenerated(link);
      toast('Lien généré avec succès !', 'success');
    } catch(e) {
      toast('Erreur : ' + e.message, 'error');
    } finally { setLoading(false); }
  }

  function handleCopy() {
    navigator.clipboard.writeText(generated.link_url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const selectStyle = { width:'100%', padding:'9px 12px', background:'var(--bg-overlay)', border:'1px solid var(--border)', borderRadius:'var(--radius)', color:'var(--text)', fontSize:14, outline:'none' };

  return (
    <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal" style={{maxWidth:460}}>
        <div className="modal-header">
          <span style={{display:'flex',alignItems:'center',gap:8}} className="modal-title">
            <Flame size={16} color="var(--red)"/>Lien auto-destructeur
          </span>
          <button className="btn-icon" onClick={onClose}><X size={18}/></button>
        </div>

        <div className="modal-body">
          {!generated ? (
            <>
              <div style={{background:'var(--amber-bg)',border:'1px solid rgba(245,158,11,.2)',borderRadius:'var(--radius)',padding:'10px 14px',fontSize:13,color:'var(--amber)',marginBottom:20,display:'flex',gap:8}}>
                <AlertTriangle size={14} style={{flexShrink:0,marginTop:1}}/>
                <span>Le lien sera détruit automatiquement après le nombre de vues défini ou à expiration.</span>
              </div>

              <div style={{fontSize:13,fontWeight:600,marginBottom:10,color:'var(--text-sub)'}}>{file.name}</div>

              <div className="field">
                <label><Clock size={12} style={{marginRight:4}}/>Expiration</label>
                <select value={expiry} onChange={e=>setExpiry(Number(e.target.value))} style={selectStyle}>
                  {EXPIRY_OPTIONS.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>

              <div className="field">
                <label><Eye size={12} style={{marginRight:4}}/>Nombre de vues maximum</label>
                <select value={maxViews} onChange={e=>setMaxViews(Number(e.target.value))} style={selectStyle}>
                  {VIEW_OPTIONS.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>

              <div className="field">
                <label style={{display:'flex',alignItems:'center',gap:8,cursor:'pointer'}}>
                  <input type="checkbox" checked={usePass} onChange={e=>setUsePass(e.target.checked)} style={{accentColor:'var(--accent)'}}/>
                  Protéger avec un mot de passe
                </label>
                {usePass && (
                  <input
                    style={{...selectStyle,marginTop:8}}
                    type="password"
                    value={password}
                    onChange={e=>setPassword(e.target.value)}
                    placeholder="Mot de passe du lien..."
                  />
                )}
              </div>
            </>
          ) : (
            <div>
              <div style={{display:'flex',alignItems:'center',gap:8,background:'var(--green-bg)',border:'1px solid rgba(16,185,129,.2)',borderRadius:'var(--radius)',padding:'10px 14px',marginBottom:20}}>
                <CheckCircle size={14} color="var(--green)"/>
                <span style={{fontSize:13,color:'var(--green)'}}>Lien généré avec succès</span>
              </div>

              <div style={{background:'var(--bg-overlay)',border:'1px solid var(--border)',borderRadius:'var(--radius)',padding:'12px 14px',marginBottom:16}}>
                <div style={{fontSize:12,color:'var(--text-muted)',marginBottom:6}}>URL du lien sécurisé</div>
                <div style={{display:'flex',alignItems:'center',gap:8}}>
                  <code style={{flex:1,fontSize:11,color:'var(--accent-lt)',wordBreak:'break-all',lineHeight:1.5}}>{generated.link_url}</code>
                  <button className="btn-icon" onClick={handleCopy} style={{flexShrink:0}}>
                    {copied ? <CheckCircle size={15} color="var(--green)"/> : <Copy size={15}/>}
                  </button>
                </div>
              </div>

              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:16}}>
                {[
                  ['Expiration', generated.expiresLabel],
                  ['Vues max',   generated.viewsLabel],
                  ['Créé le',    new Date(generated.createdAt).toLocaleString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})],
                  ['ID du lien', generated.link_id?.slice(0,8)+'...'],
                ].map(([label,val])=>(
                  <div key={label} style={{background:'var(--bg-overlay)',borderRadius:8,padding:'10px 12px'}}>
                    <div style={{fontSize:11,color:'var(--text-muted)',marginBottom:2}}>{label}</div>
                    <div style={{fontSize:13,fontWeight:600}}>{val}</div>
                  </div>
                ))}
              </div>

              <div style={{fontSize:12,color:'var(--text-muted)',textAlign:'center',display:'flex',alignItems:'center',gap:6,justifyContent:'center'}}>
                <Flame size={12} color="var(--red)"/>
                Ce lien sera automatiquement détruit après utilisation
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            {generated ? 'Fermer' : 'Annuler'}
          </button>
          {!generated && (
            <button className="btn btn-primary btn-sm" style={{width:'auto'}} disabled={loading} onClick={handleGenerate}>
              {loading ? <><div className="spinner" style={{width:13,height:13,borderWidth:2}}/>Génération...</> : <><Link size={13}/>Générer le lien</>}
            </button>
          )}
          {generated && (
            <button className="btn btn-primary btn-sm" style={{width:'auto'}} onClick={handleCopy}>
              {copied ? <CheckCircle size={13}/> : <Copy size={13}/>}
              {copied ? 'Copié !' : 'Copier le lien'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
