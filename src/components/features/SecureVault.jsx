import { useState, useEffect } from 'react';
import { Shield, Fingerprint, Lock, Unlock, AlertTriangle, CheckCircle, Plus, Trash2, Download, Eye } from 'lucide-react';

const CRED_KEY  = (uid) => `gv_webauthn_cred_${uid}`;
const VAULT_KEY = (uid) => `gv_vault_files_${uid}`;

function b64url(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');
}
function fromB64url(str) {
  const b64 = str.replace(/-/g,'+').replace(/_/g,'/');
  const bin = atob(b64);
  return Uint8Array.from(bin, c => c.charCodeAt(0)).buffer;
}

function isWebAuthnSupported() {
  return !!(window.PublicKeyCredential && navigator.credentials?.create);
}

/* ══ SECURE VAULT ══ */
export default function SecureVault({ userId, userEmail, allFiles, onViewFile, toast }) {
  const [state, setState]     = useState('locked');   // locked | registering | authenticating | unlocked
  const [vaultFiles, setVaultFiles] = useState([]);
  const [hasCredential, setHasCred] = useState(false);
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const cred = localStorage.getItem(CRED_KEY(userId));
    setHasCred(!!cred);
    setVaultFiles(JSON.parse(localStorage.getItem(VAULT_KEY(userId)) || '[]'));
  }, [userId]);

  /* Fichiers disponibles à ajouter (safe, non encore dans la chambre forte) */
  const safeFiles = allFiles.filter(f => !f.deleted && f.status === 'safe' && !vaultFiles.find(v => v.id === f.id));

  async function handleRegister() {
    if (!isWebAuthnSupported()) { setError("WebAuthn non supporté par ce navigateur."); return; }
    setLoading(true); setError('');
    try {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const userId8   = crypto.getRandomValues(new Uint8Array(16));
      const credential = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'GhostVault', id: window.location.hostname },
          user: { id: userId8, name: userEmail, displayName: userEmail },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
          authenticatorSelection: { userVerification: 'required', residentKey: 'preferred' },
          timeout: 60000,
        },
      });
      // Sauvegarder l'ID de credential
      const stored = { id: b64url(credential.rawId), type: credential.type, registered: new Date().toISOString() };
      localStorage.setItem(CRED_KEY(userId), JSON.stringify(stored));
      setHasCred(true);
      setState('unlocked');
      toast('Empreinte enregistrée — Chambre forte activée ✓', 'success');
    } catch(e) {
      if (e.name === 'NotAllowedError') setError('Authentification annulée ou délai dépassé.');
      else setError(e.message);
    } finally { setLoading(false); }
  }

  async function handleAuthenticate() {
    if (!isWebAuthnSupported()) { setError("WebAuthn non supporté par ce navigateur."); return; }
    const stored = JSON.parse(localStorage.getItem(CRED_KEY(userId)) || 'null');
    if (!stored) { setState('registering'); return; }
    setLoading(true); setError('');
    try {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [{ type: 'public-key', id: fromB64url(stored.id) }],
          userVerification: 'required',
          timeout: 60000,
        },
      });
      setState('unlocked');
      toast('Authentification réussie — Chambre forte déverrouillée', 'success');
    } catch(e) {
      if (e.name === 'NotAllowedError') setError('Authentification annulée ou délai dépassé.');
      else setError(e.message);
    } finally { setLoading(false); }
  }

  function addToVault(file) {
    const updated = [...vaultFiles, file];
    setVaultFiles(updated);
    localStorage.setItem(VAULT_KEY(userId), JSON.stringify(updated));
    toast(`${file.name} ajouté à la chambre forte.`, 'success');
  }

  function removeFromVault(id) {
    const updated = vaultFiles.filter(f => f.id !== id);
    setVaultFiles(updated);
    localStorage.setItem(VAULT_KEY(userId), JSON.stringify(updated));
  }

  function resetVault() {
    if (!confirm('Supprimer toutes les données de la chambre forte et l\'empreinte enregistrée ?')) return;
    localStorage.removeItem(CRED_KEY(userId));
    localStorage.removeItem(VAULT_KEY(userId));
    setHasCred(false);
    setVaultFiles([]);
    setState('locked');
    toast('Chambre forte réinitialisée.', 'info');
  }

  /* ── Locked screen ── */
  if (state === 'locked' || state === 'registering' || state === 'authenticating') {
    const isReg = !hasCredential || state === 'registering';
    return (
      <div style={{height:'100%',display:'flex',alignItems:'center',justifyContent:'center'}}>
        <div style={{maxWidth:380,width:'100%',textAlign:'center',padding:24}}>
          {/* Animated lock icon */}
          <div style={{
            width:96,height:96,borderRadius:'50%',margin:'0 auto 24px',
            background:'radial-gradient(circle, rgba(124,58,237,.2) 0%, transparent 70%)',
            display:'flex',alignItems:'center',justifyContent:'center',
            border:'2px solid var(--border-accent)',
            animation:'pulse 3s ease-in-out infinite',
          }}>
            {isReg
              ? <Fingerprint size={48} color="var(--accent-lt)"/>
              : <Lock size={48} color="var(--accent-lt)"/>
            }
          </div>

          <h2 style={{fontSize:22,fontWeight:700,marginBottom:8}}>Chambre Forte</h2>
          <p style={{fontSize:14,color:'var(--text-sub)',marginBottom:8,lineHeight:1.6}}>
            {isReg
              ? "Enregistrez votre empreinte biométrique ou clé de sécurité pour protéger vos fichiers les plus sensibles."
              : "Vérifiez votre identité pour accéder à vos fichiers ultra-protégés."}
          </p>
          <p style={{fontSize:12,color:'var(--text-muted)',marginBottom:28}}>
            {isReg ? "WebAuthn · Biométrie · Clé FIDO2" : `Credential enregistré le ${new Date(JSON.parse(localStorage.getItem(CRED_KEY(userId))||'{}').registered||'').toLocaleDateString('fr-FR')}`}
          </p>

          {error && (
            <div className="error-banner" style={{marginBottom:16,textAlign:'left'}}>
              <AlertTriangle size={14}/>{error}
            </div>
          )}

          {!isWebAuthnSupported() && (
            <div className="error-banner" style={{marginBottom:16,textAlign:'left'}}>
              <AlertTriangle size={14}/>Votre navigateur ne supporte pas WebAuthn.
            </div>
          )}

          <button
            className="btn btn-primary"
            disabled={loading || !isWebAuthnSupported()}
            onClick={isReg ? handleRegister : handleAuthenticate}
          >
            {loading ? (
              <><div className="spinner" style={{width:16,height:16,borderWidth:2}}/>Vérification...</>
            ) : isReg ? (
              <><Fingerprint size={16}/>Enregistrer mon empreinte</>
            ) : (
              <><Unlock size={16}/>Déverrouiller la chambre forte</>
            )}
          </button>

          {hasCredential && state !== 'registering' && (
            <button
              className="btn btn-ghost btn-sm"
              style={{marginTop:10,width:'100%'}}
              onClick={resetVault}
            >
              Réinitialiser la chambre forte
            </button>
          )}
        </div>
      </div>
    );
  }

  /* ── Unlocked screen ── */
  return (
    <div style={{height:'100%',display:'flex',flexDirection:'column'}}>
      <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:24}}>
        <div style={{width:36,height:36,borderRadius:10,background:'rgba(124,58,237,.2)',border:'1px solid var(--border-accent)',display:'flex',alignItems:'center',justifyContent:'center'}}>
          <Unlock size={18} color="var(--accent-lt)"/>
        </div>
        <div>
          <h2 style={{fontSize:18,fontWeight:700}}>Chambre Forte — Déverrouillée</h2>
          <p style={{fontSize:12,color:'var(--text-muted)'}}>Fichiers ultra-protégés · {vaultFiles.length} fichier{vaultFiles.length>1?'s':''}</p>
        </div>
        <button className="btn btn-ghost btn-sm" style={{marginLeft:'auto'}} onClick={()=>setState('locked')}>
          <Lock size={13}/>Verrouiller
        </button>
      </div>

      {/* Add files section */}
      {safeFiles.length > 0 && (
        <div style={{background:'var(--bg-overlay)',borderRadius:'var(--radius)',border:'1px solid var(--border)',padding:'12px 16px',marginBottom:20}}>
          <div style={{fontSize:13,fontWeight:600,marginBottom:10,color:'var(--text-sub)'}}>
            <Plus size={13} style={{marginRight:4}}/>Ajouter à la chambre forte
          </div>
          <div style={{display:'flex',flexWrap:'wrap',gap:8}}>
            {safeFiles.slice(0,6).map(f => (
              <button key={f.id} className="btn btn-ghost btn-sm" onClick={()=>addToVault(f)} style={{fontSize:12}}>
                <Plus size={11}/>{f.name.length>20 ? f.name.slice(0,20)+'...' : f.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Vault files */}
      {vaultFiles.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Shield size={64}/></div>
          <div className="empty-title">Chambre forte vide</div>
          <div className="empty-sub">Ajoutez vos fichiers les plus sensibles ici pour une protection maximale.</div>
        </div>
      ) : (
        <div style={{display:'flex',flexDirection:'column',gap:6}}>
          {vaultFiles.map(f => (
            <div key={f.id} style={{background:'var(--bg-surface)',border:'1px solid var(--border)',borderRadius:'var(--radius)',padding:'12px 16px',display:'flex',alignItems:'center',gap:12}}>
              <div style={{width:36,height:36,borderRadius:8,background:'rgba(124,58,237,.15)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,flexShrink:0}}>🔒</div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:14,fontWeight:600,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{f.name}</div>
                <div style={{fontSize:11,color:'var(--text-muted)'}}>Ajouté à la chambre forte</div>
              </div>
              <span style={{fontSize:11,background:'rgba(124,58,237,.15)',color:'var(--accent-lt)',padding:'2px 8px',borderRadius:99,flexShrink:0}}>
                <Shield size={10} style={{marginRight:3}}/>Protégé
              </span>
              <button className="btn-icon" onClick={()=>onViewFile(f)} title="Prévisualiser">
                <Eye size={14}/>
              </button>
              <button className="btn-icon" style={{color:'var(--red)'}} onClick={()=>removeFromVault(f.id)} title="Retirer">
                <Trash2 size={14}/>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
