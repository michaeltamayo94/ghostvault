import { useState } from 'react';
import { Shield, Mail, AlertTriangle, Download, Copy, CheckCircle, X, Lock } from 'lucide-react';
import { watermarkFile } from '../services/api.js';

export default function WatermarkModal({ file, onClose, onWatermarked, toast }) {
  const [email,   setEmail]   = useState('');
  const [loading, setLoading] = useState(false);
  const [result,  setResult]  = useState(null);
  const [copied,  setCopied]  = useState(false);
  const [error,   setError]   = useState('');

  async function handleGenerate() {
    if (!email.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = await watermarkFile(file.fileId, email.trim());
      setResult(data);
      onWatermarked?.(file.id);
      toast('PDF protégé généré avec succès ✓', 'success');
    } catch (e) {
      setError('Erreur : ' + (e.message || 'inconnue'));
    } finally {
      setLoading(false);
    }
  }

  function handleCopy(text) {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <span className="modal-title" style={{ display:'flex', alignItems:'center', gap:8 }}>
            <Shield size={16} color="var(--accent-lt)"/>Protéger & Partager
          </span>
          <button className="btn-icon" onClick={onClose}><X size={18}/></button>
        </div>

        <div className="modal-body">
          {/* File info */}
          <div style={{
            background:'var(--bg-overlay)', borderRadius:'var(--radius)',
            padding:'10px 14px', marginBottom:20,
            display:'flex', alignItems:'center', gap:10,
            border:'1px solid var(--border)',
          }}>
            <span style={{ fontSize:24 }}>📕</span>
            <div>
              <div style={{ fontWeight:600, fontSize:14 }}>{file.name}</div>
              <div style={{ fontSize:12, color:'var(--text-muted)' }}>PDF · Watermark invisible</div>
            </div>
          </div>

          {!result ? (
            <>
              {/* Explanation */}
              <div style={{
                background:'rgba(124,58,237,.08)', border:'1px solid rgba(124,58,237,.2)',
                borderRadius:'var(--radius)', padding:'12px 14px', marginBottom:20,
                fontSize:13, color:'var(--text-sub)', lineHeight:1.6,
              }}>
                <Lock size={13} style={{ marginRight:6, verticalAlign:'middle', color:'var(--accent-lt)' }}/>
                Un identifiant invisible sera intégré dans le PDF. Si ce document fuite, vous saurez qui l'a partagé.
              </div>

              <div className="field">
                <label>Email du destinataire</label>
                <div className="field-input-wrap">
                  <Mail size={15}/>
                  <input
                    type="email"
                    placeholder="client@example.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && email && handleGenerate()}
                    autoFocus
                  />
                </div>
              </div>

              {error && (
                <div className="error-banner">
                  <AlertTriangle size={14}/>{error}
                </div>
              )}
            </>
          ) : (
            /* Result */
            <div>
              <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:16, color:'var(--green)' }}>
                <CheckCircle size={18}/>
                <span style={{ fontWeight:600, fontSize:15 }}>PDF protégé généré</span>
              </div>

              {/* Watermark ID badge */}
              <div style={{ marginBottom:16 }}>
                <div style={{ fontSize:12, color:'var(--text-muted)', marginBottom:6 }}>Watermark ID</div>
                <div style={{
                  fontFamily:'monospace', fontSize:13,
                  background:'var(--bg-overlay)',
                  border:'1px solid var(--border)',
                  borderRadius:'var(--radius)',
                  padding:'10px 14px',
                  letterSpacing:'0.05em',
                  color:'var(--accent-lt)',
                  display:'flex', alignItems:'center', gap:8,
                  wordBreak:'break-all',
                }}>
                  <Shield size={13} style={{ flexShrink:0 }}/>
                  {result.watermark_id}
                </div>
              </div>

              {/* Meta cards */}
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:16 }}>
                <div style={{
                  background:'var(--bg-overlay)', border:'1px solid var(--border)',
                  borderRadius:'var(--radius)', padding:'10px 12px',
                }}>
                  <div style={{ fontSize:11, color:'var(--text-muted)', marginBottom:3 }}>Destinataire</div>
                  <div style={{ fontSize:13, fontWeight:600, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                    {result.recipient_email}
                  </div>
                </div>
                <div style={{
                  background:'var(--bg-overlay)', border:'1px solid var(--border)',
                  borderRadius:'var(--radius)', padding:'10px 12px',
                }}>
                  <div style={{ fontSize:11, color:'var(--text-muted)', marginBottom:3 }}>Fichier protégé</div>
                  <div style={{ fontSize:13, fontWeight:600, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                    {result.filename}
                  </div>
                </div>
              </div>

              {/* Download + copy */}
              {result.download_url && (
                <div style={{ display:'flex', gap:8 }}>
                  <a
                    href={result.download_url}
                    download={result.filename}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary btn-sm"
                    style={{ flex:1, justifyContent:'center', textDecoration:'none' }}
                  >
                    <Download size={14}/>Télécharger le PDF protégé
                  </a>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleCopy(result.download_url)}
                    style={{ flexShrink:0 }}
                  >
                    {copied
                      ? <CheckCircle size={14} color="var(--green)"/>
                      : <Copy size={14}/>
                    }
                    {copied ? 'Copié' : 'Copier'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            {result ? 'Fermer' : 'Annuler'}
          </button>
          {!result && (
            <button
              className="btn btn-primary btn-sm"
              style={{ width:'auto' }}
              disabled={!email.trim() || loading}
              onClick={handleGenerate}
            >
              {loading ? (
                <><div className="spinner" style={{ width:14, height:14, borderWidth:2 }}/>Génération...</>
              ) : (
                <><Shield size={14}/>Générer le PDF protégé</>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
