/**
 * AuditTrail — deux usages :
 *   1. <AuditModal file={file} onClose={fn} toast={fn}/>
 *      → modale par fichier, appelle GET /audit?file_id=…&days=N
 *   2. <AuditTrail userId={…} userEmail={…}/>
 *      → page globale (log local) — conservée pour la nav sidebar
 *
 * logAudit(userId, action, fileName, extra) — log local (sidebar)
 */

import { useState, useEffect, useCallback } from 'react';
import {
  X, FileText, Download, RefreshCw, Filter,
  Shield, AlertTriangle, User, Globe, Clock, Activity,
  Search,
} from 'lucide-react';
import { fetchAudit } from '../../services/api.js';

/* ─────────────────────────────────────────
   SECTION A — LOG LOCAL (sidebar globale)
───────────────────────────────────────── */
function auditKey(uid) { return `gv_audit_${uid}`; }

export function logAudit(userId, action, fileName = null, extra = {}) {
  const key    = auditKey(userId);
  const events = JSON.parse(localStorage.getItem(key) || '[]');
  const entry  = {
    id:        crypto.randomUUID?.() || Date.now().toString(36),
    action, fileName,
    timestamp: new Date().toISOString(),
    status:    'success',
    ...extra,
  };
  localStorage.setItem(key, JSON.stringify([entry, ...events].slice(0, 500)));
}

export function getAuditLog(userId) {
  return JSON.parse(localStorage.getItem(auditKey(userId)) || '[]');
}

/* ─────────────────────────────────────────
   SECTION B — HELPERS COMMUNS
───────────────────────────────────────── */
const DAYS_OPTIONS = [
  { value: 7,  label: '7 jours'  },
  { value: 30, label: '30 jours' },
  { value: 90, label: '90 jours' },
];

const EVENT_LABELS = {
  GetObject:    { label: 'Téléchargement', color: '#10b981', bg: 'rgba(16,185,129,0.12)'  },
  PutObject:    { label: 'Upload',         color: '#60a5fa', bg: 'rgba(59,130,246,0.12)'   },
  DeleteObject: { label: 'Suppression',    color: '#ef4444', bg: 'rgba(239,68,68,0.12)'    },
  HeadObject:   { label: 'Consultation',   color: '#a78bfa', bg: 'rgba(124,58,237,0.12)'   },
};

function eventInfo(name) {
  return EVENT_LABELS[name] ?? { label: name, color: '#94a3b8', bg: 'rgba(148,163,184,0.1)' };
}

function fmt(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

function fmtShort(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}

/* ─────────────────────────────────────────
   SECTION C — MODALE AUDIT PAR FICHIER
───────────────────────────────────────── */
export function AuditModal({ file, onClose, toast }) {
  const [days,    setDays]    = useState(30);
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');
  const [search,  setSearch]  = useState('');
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async (d) => {
    if (!file.fileId) { setError('ID de fichier manquant.'); return; }
    setLoading(true); setError('');
    try {
      const res = await fetchAudit(file.fileId, d);
      setData(res);
    } catch (e) {
      setError('Impossible de charger l\'audit : ' + e.message);
    } finally { setLoading(false); }
  }, [file.fileId]);

  useEffect(() => { load(days); }, []);

  function handleDaysChange(d) {
    setDays(d);
    load(d);
  }

  /* ── stats ── */
  const events = data?.events ?? [];
  const filtered = events.filter(e =>
    !search ||
    (e.user ?? '').toLowerCase().includes(search.toLowerCase()) ||
    (e.source_ip ?? '').includes(search) ||
    (e.event_name ?? '').toLowerCase().includes(search.toLowerCase())
  );

  const distinctUsers = new Set(events.map(e => e.user).filter(Boolean)).size;
  const lastAccess    = events[0]?.event_time ?? null;

  /* ── PDF export ── */
  async function handleExport() {
    setExporting(true);
    try {
      const { default: jsPDF }     = await import('jspdf');
      const { default: autoTable } = await import('jspdf-autotable');

      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

      // ── fond sombre header
      doc.setFillColor(7, 7, 15);
      doc.rect(0, 0, 297, 36, 'F');

      // ── logo text
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(20);
      doc.setTextColor(167, 139, 250);
      doc.text('GhostVault', 14, 16);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(140, 140, 170);
      doc.text('Rapport d\'audit — Accès fichier', 14, 23);

      // ── méta
      doc.setFontSize(8);
      doc.setTextColor(80, 80, 100);
      doc.text(`Fichier : ${data.filename ?? file.name}`, 14, 30);
      doc.text(`Période : ${data.period_days} jours`, 100, 30);
      doc.text(`Généré le : ${fmt(data.generated_at ?? new Date().toISOString())}`, 180, 30);

      // ── summary bar
      doc.setFillColor(14, 14, 28);
      doc.rect(0, 36, 297, 18, 'F');
      const summaryItems = [
        ['Total accès', data.total_events ?? events.length],
        ['Dernier accès', fmtShort(lastAccess)],
        ['Utilisateurs', distinctUsers],
        ['Période', `${data.period_days} jours`],
      ];
      summaryItems.forEach(([label, val], i) => {
        const x = 14 + i * 72;
        doc.setFontSize(7); doc.setTextColor(80, 80, 120);
        doc.text(label.toUpperCase(), x, 42);
        doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(220, 220, 255);
        doc.text(String(val), x, 49);
        doc.setFont('helvetica', 'normal');
      });

      // ── table
      autoTable(doc, {
        startY: 58,
        head: [['Date & Heure', 'Action', 'Utilisateur', 'Adresse IP', 'Région', 'User-Agent']],
        body: filtered.map(e => [
          fmt(e.event_time),
          eventInfo(e.event_name).label,
          e.user ?? '—',
          e.source_ip ?? '—',
          e.region ?? '—',
          (e.user_agent ?? '—').slice(0, 55),
        ]),
        headStyles: {
          fillColor: [14, 14, 28],
          textColor: [167, 139, 250],
          fontStyle: 'bold', fontSize: 8,
          lineColor: [30, 30, 50], lineWidth: 0.3,
        },
        bodyStyles: {
          fillColor: [20, 20, 42],
          textColor: [200, 200, 230], fontSize: 7.5,
        },
        alternateRowStyles: { fillColor: [16, 16, 34] },
        styles: { cellPadding: 2.5, overflow: 'ellipsize' },
        columnStyles: {
          0: { cellWidth: 38 },
          1: { cellWidth: 28 },
          2: { cellWidth: 46 },
          3: { cellWidth: 32 },
          4: { cellWidth: 20 },
          5: { cellWidth: 'auto' },
        },
      });

      // ── footer
      const pageCount = doc.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(7); doc.setTextColor(60, 60, 90);
        doc.text(
          `GhostVault · Confidentiel · Page ${i}/${pageCount}`,
          148, 205, { align: 'center' }
        );
      }

      const safeName = (data.filename ?? file.name).replace(/[^a-z0-9]/gi, '_');
      doc.save(`ghostvault-audit-${safeName}-${days}j.pdf`);
      toast && toast('PDF exporté avec succès.', 'success');
    } catch (e) {
      console.error(e);
      toast && toast('Erreur export PDF : ' + e.message, 'error');
    } finally { setExporting(false); }
  }

  /* ── styles ── */
  const C = {
    backdrop: { position:'fixed',inset:0,background:'rgba(0,0,0,0.75)',backdropFilter:'blur(5px)',zIndex:100,display:'flex',alignItems:'center',justifyContent:'center',padding:20,animation:'fadeIn .2s ease' },
    modal:    { background:'#0e0e1c',border:'1px solid rgba(255,255,255,0.07)',borderRadius:18,width:'100%',maxWidth:860,maxHeight:'90vh',display:'flex',flexDirection:'column',boxShadow:'0 12px 60px rgba(0,0,0,0.8)',animation:'fadeUp .25s ease' },
    header:   { display:'flex',alignItems:'center',gap:12,padding:'18px 24px',borderBottom:'1px solid rgba(255,255,255,0.07)',flexShrink:0 },
    body:     { flex:1,overflow:'auto',padding:'20px 24px' },
    footer:   { padding:'14px 24px',borderTop:'1px solid rgba(255,255,255,0.07)',display:'flex',justifyContent:'flex-end',gap:10,flexShrink:0 },
    iconBox:  (bg, color) => ({ width:34,height:34,borderRadius:9,background:bg,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,color }),
    statCard: { background:'#14142a',border:'1px solid rgba(255,255,255,0.07)',borderRadius:10,padding:'12px 16px',flex:1 },
    statLabel:{ fontSize:11,color:'rgba(255,255,255,0.35)',marginBottom:4,textTransform:'uppercase',letterSpacing:'.06em' },
    statVal:  { fontSize:20,fontWeight:800,color:'#ededff' },
    dayBtn:   (active) => ({ padding:'6px 14px',borderRadius:8,border:`1px solid ${active?'rgba(167,139,250,0.45)':'rgba(255,255,255,0.07)'}`,background:active?'rgba(124,58,237,0.15)':'transparent',color:active?'#a78bfa':'rgba(255,255,255,0.4)',fontSize:12,fontWeight:600,cursor:'pointer',transition:'all .15s' }),
    badgeEvt: (name) => { const i = eventInfo(name); return { display:'inline-flex',alignItems:'center',gap:4,fontSize:11,fontWeight:700,padding:'2px 8px',borderRadius:99,color:i.color,background:i.bg }; },
    row:      { display:'flex',alignItems:'center',gap:0,padding:'10px 0',borderBottom:'1px solid rgba(255,255,255,0.04)',transition:'background .1s' },
    cell:     (w, align='left') => ({ width:w,flexShrink:0,fontSize:12,color:'rgba(255,255,255,0.6)',textAlign:align,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',paddingRight:8 }),
    hcell:    (w, align='left') => ({ width:w,flexShrink:0,fontSize:10,fontWeight:700,textTransform:'uppercase',letterSpacing:'.07em',color:'rgba(255,255,255,0.25)',textAlign:align,paddingRight:8 }),
    btnPrimary: (dis) => ({ display:'flex',alignItems:'center',gap:7,padding:'9px 18px',borderRadius:9,border:'none',cursor:dis?'not-allowed':'pointer',background:dis?'#1e1a38':'linear-gradient(135deg,#7c3aed,#6d28d9)',color:dis?'rgba(255,255,255,0.25)':'#fff',fontSize:13,fontWeight:700,boxShadow:dis?'none':'0 2px 12px rgba(124,58,237,0.4)',transition:'all .2s' }),
    btnGhost: { padding:'9px 16px',borderRadius:9,border:'1px solid rgba(255,255,255,0.07)',background:'transparent',color:'rgba(255,255,255,0.4)',fontSize:13,fontWeight:600,cursor:'pointer' },
    spinner:  { width:14,height:14,borderRadius:'50%',border:'2px solid rgba(255,255,255,0.15)',borderTopColor:'#fff',animation:'spin .7s linear infinite',display:'inline-block' },
  };

  return (
    <div style={C.backdrop} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={C.modal}>

        {/* ── Header ── */}
        <div style={C.header}>
          <div style={C.iconBox('rgba(124,58,237,0.15)', '#a78bfa')}><Activity size={16}/></div>
          <div style={{ flex:1,minWidth:0 }}>
            <div style={{ fontWeight:700,fontSize:15,color:'#ededff' }}>Audit Trail</div>
            <div style={{ fontSize:12,color:'rgba(255,255,255,0.35)',marginTop:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap' }}>
              {file.name}
            </div>
          </div>
          {/* Filtre période */}
          <div style={{ display:'flex',gap:4 }}>
            {DAYS_OPTIONS.map(o => (
              <button key={o.value} style={C.dayBtn(days === o.value)} onClick={() => handleDaysChange(o.value)}>
                {o.label}
              </button>
            ))}
          </div>
          <button style={{ background:'none',border:'none',color:'rgba(255,255,255,0.35)',cursor:'pointer',padding:6,borderRadius:6,display:'flex',marginLeft:4 }} onClick={() => load(days)} title="Actualiser">
            <RefreshCw size={15}/>
          </button>
          <button style={{ background:'none',border:'none',color:'rgba(255,255,255,0.35)',cursor:'pointer',padding:6,borderRadius:6,display:'flex' }} onClick={onClose}>
            <X size={18}/>
          </button>
        </div>

        {/* ── Body ── */}
        <div style={C.body}>

          {/* Loading */}
          {loading && (
            <div style={{ display:'flex',alignItems:'center',justifyContent:'center',gap:10,padding:60,color:'rgba(255,255,255,0.3)' }}>
              <div style={C.spinner}/>
              <span style={{ fontSize:13 }}>Chargement de l'audit…</span>
            </div>
          )}

          {/* Error */}
          {!loading && error && (
            <div style={{ background:'rgba(239,68,68,0.08)',border:'1px solid rgba(239,68,68,0.2)',borderRadius:10,padding:'14px 16px',color:'#f87171',fontSize:13,display:'flex',gap:10,alignItems:'flex-start' }}>
              <AlertTriangle size={15} style={{ flexShrink:0,marginTop:1 }}/>{error}
            </div>
          )}

          {/* Data */}
          {!loading && !error && data && (
            <>
              {/* Résumé stats */}
              <div style={{ display:'flex',gap:10,marginBottom:20 }}>
                {[
                  { label:'Total accès', value: data.total_events ?? events.length, icon:<Activity size={14} color="#a78bfa"/> },
                  { label:'Dernier accès', value: fmtShort(lastAccess), icon:<Clock size={14} color="#60a5fa"/> },
                  { label:'Utilisateurs', value: distinctUsers, icon:<User size={14} color="#10b981"/> },
                  { label:'Période', value: `${data.period_days} jours`, icon:<Filter size={14} color="#f59e0b"/> },
                ].map(s => (
                  <div key={s.label} style={C.statCard}>
                    <div style={{ display:'flex',alignItems:'center',gap:6,marginBottom:6 }}>
                      {s.icon}
                      <span style={C.statLabel}>{s.label}</span>
                    </div>
                    <div style={C.statVal}>{s.value ?? '—'}</div>
                  </div>
                ))}
              </div>

              {/* Barre de recherche */}
              <div style={{ display:'flex',alignItems:'center',gap:8,background:'#14142a',border:'1px solid rgba(255,255,255,0.07)',borderRadius:9,padding:'0 12px',marginBottom:16,transition:'border-color .2s' }}>
                <Search size={13} color="rgba(255,255,255,0.25)"/>
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Filtrer par utilisateur, IP, action…"
                  style={{ flex:1,background:'none',border:'none',outline:'none',color:'#ededff',fontSize:13,padding:'10px 0' }}
                />
                {search && (
                  <button onClick={() => setSearch('')} style={{ background:'none',border:'none',color:'rgba(255,255,255,0.3)',cursor:'pointer',display:'flex',padding:2 }}><X size={13}/></button>
                )}
              </div>

              {/* Tableau */}
              {filtered.length === 0 ? (
                <div style={{ textAlign:'center',padding:48,color:'rgba(255,255,255,0.25)' }}>
                  <Shield size={40} style={{ opacity:.3,display:'block',margin:'0 auto 12px' }}/>
                  <div style={{ fontSize:14 }}>{search ? `Aucun résultat pour "${search}"` : 'Aucun accès enregistré sur cette période.'}</div>
                </div>
              ) : (
                <div style={{ borderRadius:10,border:'1px solid rgba(255,255,255,0.07)',overflow:'hidden' }}>
                  {/* Header ligne */}
                  <div style={{ display:'flex',alignItems:'center',padding:'8px 14px',background:'rgba(255,255,255,0.03)',borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
                    <div style={C.hcell(170)}>Date & Heure</div>
                    <div style={C.hcell(130)}>Action</div>
                    <div style={C.hcell(180)}>Utilisateur</div>
                    <div style={C.hcell(120)}>Adresse IP</div>
                    <div style={C.hcell(70)}>Région</div>
                    <div style={{ ...C.hcell('auto'), flex:1 }}>User-Agent</div>
                  </div>

                  {/* Lignes */}
                  <div style={{ maxHeight:360,overflowY:'auto' }}>
                    {filtered.map((e, i) => (
                      <div
                        key={i}
                        style={{ display:'flex',alignItems:'center',padding:'10px 14px',borderBottom:'1px solid rgba(255,255,255,0.04)',transition:'background .1s' }}
                        onMouseEnter={el => el.currentTarget.style.background = 'rgba(255,255,255,0.02)'}
                        onMouseLeave={el => el.currentTarget.style.background = 'transparent'}
                      >
                        <div style={C.cell(170)}>
                          <span style={{ fontVariantNumeric:'tabular-nums' }}>{fmt(e.event_time)}</span>
                        </div>
                        <div style={{ ...C.cell(130) }}>
                          <span style={C.badgeEvt(e.event_name)}>
                            {eventInfo(e.event_name).label}
                          </span>
                        </div>
                        <div style={{ ...C.cell(180),display:'flex',alignItems:'center',gap:6 }}>
                          <User size={11} color="rgba(255,255,255,0.25)" style={{ flexShrink:0 }}/>
                          {e.user ?? '—'}
                        </div>
                        <div style={{ ...C.cell(120),display:'flex',alignItems:'center',gap:5 }}>
                          <Globe size={11} color="rgba(255,255,255,0.25)" style={{ flexShrink:0 }}/>
                          {e.source_ip ?? '—'}
                        </div>
                        <div style={C.cell(70)}>
                          <span style={{ fontSize:10,background:'rgba(255,255,255,0.06)',padding:'1px 6px',borderRadius:4 }}>
                            {e.region ?? '—'}
                          </span>
                        </div>
                        <div style={{ ...C.cell('auto'),flex:1,color:'rgba(255,255,255,0.3)',fontSize:11 }} title={e.user_agent}>
                          {(e.user_agent ?? '—').slice(0, 60)}{(e.user_agent ?? '').length > 60 ? '…' : ''}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Compte résultats */}
                  <div style={{ padding:'8px 14px',background:'rgba(255,255,255,0.02)',fontSize:11,color:'rgba(255,255,255,0.25)',display:'flex',justifyContent:'space-between' }}>
                    <span>{filtered.length} événement{filtered.length > 1 ? 's' : ''} affiché{filtered.length > 1 ? 's' : ''}</span>
                    <span>Généré le {fmtShort(data.generated_at)}</span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* ── Footer ── */}
        <div style={C.footer}>
          <button style={C.btnGhost} onClick={onClose}>Fermer</button>
          <button
            style={C.btnPrimary(exporting || !data || filtered.length === 0)}
            disabled={exporting || !data || filtered.length === 0}
            onClick={handleExport}
          >
            {exporting
              ? <><div style={C.spinner}/>Export en cours…</>
              : <><FileText size={13}/>Exporter PDF</>}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────
   SECTION D — PAGE GLOBALE (sidebar)
   Conservée telle quelle pour la nav
───────────────────────────────────────── */
const AUDIT_ACTIONS = {
  UPLOAD:       { label:'Upload',           color:'var(--blue)'      },
  DOWNLOAD:     { label:'Téléchargement',   color:'var(--green)'     },
  PREVIEW:      { label:'Prévisualisation', color:'var(--accent-lt)' },
  SHARE:        { label:'Partage',          color:'var(--amber)'     },
  DELETE:       { label:'Suppression',      color:'var(--red)'       },
  VAULT_ACCESS: { label:'Chambre forte',    color:'var(--accent-lt)' },
};

function fmtLocal(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('fr-FR', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
}

export default function AuditTrail({ userId, userEmail }) {
  const [events, setEvents] = useState([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [exporting, setExporting] = useState(false);

  useEffect(() => { setEvents(getAuditLog(userId)); }, [userId]);

  const filtered = events.filter(e => {
    if (filter !== 'ALL' && e.action !== filter) return false;
    if (search && !(e.fileName ?? '').toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  async function exportPDF() {
    setExporting(true);
    try {
      const { default: jsPDF }     = await import('jspdf');
      const { default: autoTable } = await import('jspdf-autotable');
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      doc.setFillColor(7, 7, 15); doc.rect(0, 0, 297, 30, 'F');
      doc.setTextColor(167, 139, 250); doc.setFontSize(18); doc.setFont('helvetica','bold');
      doc.text('GhostVault — Audit Trail', 14, 18);
      doc.setTextColor(78, 78, 122); doc.setFontSize(9); doc.setFont('helvetica','normal');
      doc.text(`Généré le ${new Date().toLocaleString('fr-FR')} · ${userEmail}`, 14, 25);
      autoTable(doc, {
        startY: 35,
        head: [['Date', 'Action', 'Fichier', 'Statut']],
        body: filtered.map(e => [fmtLocal(e.timestamp), AUDIT_ACTIONS[e.action]?.label ?? e.action, e.fileName ?? '—', e.status ?? 'success']),
        headStyles: { fillColor:[14,14,28], textColor:[167,139,250], fontStyle:'bold', fontSize:9 },
        bodyStyles: { fillColor:[20,20,42], textColor:[237,237,255], fontSize:8 },
        alternateRowStyles: { fillColor:[28,28,54] },
      });
      doc.save(`ghostvault-audit-global-${new Date().toISOString().slice(0,10)}.pdf`);
    } catch(e) { console.error(e); }
    finally { setExporting(false); }
  }

  const selectStyle = { background:'var(--bg-overlay)',border:'1px solid var(--border)',borderRadius:'var(--radius)',color:'var(--text)',fontSize:13,padding:'7px 12px',outline:'none' };

  return (
    <div style={{ height:'100%',display:'flex',flexDirection:'column' }}>
      <div style={{ display:'flex',alignItems:'center',gap:12,marginBottom:24 }}>
        <div>
          <h2 style={{ fontSize:20,fontWeight:700,marginBottom:4 }}>Audit Trail</h2>
          <p style={{ fontSize:13,color:'var(--text-muted)' }}>{events.length} événements locaux enregistrés</p>
        </div>
        <div style={{ marginLeft:'auto',display:'flex',gap:10 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => { localStorage.removeItem(auditKey(userId)); setEvents([]); }}>
            <X size={13}/>Vider
          </button>
          <button className="btn btn-primary btn-sm" style={{ width:'auto' }} onClick={exportPDF} disabled={exporting || filtered.length === 0}>
            {exporting ? <><div className="spinner" style={{ width:13,height:13,borderWidth:2 }}/>Export…</> : <><FileText size={13}/>Exporter PDF</>}
          </button>
        </div>
      </div>
      <div style={{ display:'flex',gap:10,marginBottom:16,flexWrap:'wrap' }}>
        <div className="search-wrap" style={{ flex:1,maxWidth:320 }}>
          <Search size={13}/>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher un fichier…"/>
        </div>
        <select value={filter} onChange={e => setFilter(e.target.value)} style={selectStyle}>
          <option value="ALL">Toutes les actions</option>
          {Object.entries(AUDIT_ACTIONS).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <span style={{ fontSize:13,color:'var(--text-muted)',alignSelf:'center' }}>{filtered.length} résultat{filtered.length > 1 ? 's' : ''}</span>
      </div>
      <div style={{ flex:1,overflow:'auto',borderRadius:'var(--radius-lg)',border:'1px solid var(--border)' }}>
        {filtered.length === 0 ? (
          <div style={{ display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:60,gap:12,color:'var(--text-muted)' }}>
            <Shield size={48} style={{ opacity:.3 }}/>
            <span style={{ fontWeight:600 }}>Aucun événement</span>
          </div>
        ) : (
          <table style={{ width:'100%',borderCollapse:'collapse' }}>
            <thead>
              <tr style={{ background:'var(--bg-overlay)',position:'sticky',top:0 }}>
                {['Date','Action','Fichier','Statut'].map(h => (
                  <th key={h} style={{ padding:'10px 14px',fontSize:11,fontWeight:600,textTransform:'uppercase',letterSpacing:'.06em',color:'var(--text-muted)',textAlign:'left',borderBottom:'1px solid var(--border)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map(e => {
                const ac = AUDIT_ACTIONS[e.action];
                return (
                  <tr key={e.id} style={{ borderBottom:'1px solid var(--border)' }}
                    onMouseEnter={el => el.currentTarget.style.background = 'var(--bg-overlay)'}
                    onMouseLeave={el => el.currentTarget.style.background = 'transparent'}>
                    <td style={{ padding:'10px 14px',fontSize:13,color:'var(--text-muted)',whiteSpace:'nowrap' }}>{fmtLocal(e.timestamp)}</td>
                    <td style={{ padding:'10px 14px' }}>
                      <span style={{ display:'inline-flex',alignItems:'center',gap:5,fontSize:12,fontWeight:600,color:ac?.color??'var(--text)',background:`${ac?.color??'#888'}18`,padding:'3px 8px',borderRadius:99 }}>
                        {ac?.label ?? e.action}
                      </span>
                    </td>
                    <td style={{ padding:'10px 14px',fontSize:13,maxWidth:200,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap' }}>
                      {e.fileName ?? <span style={{ color:'var(--text-muted)' }}>—</span>}
                    </td>
                    <td style={{ padding:'10px 14px' }}>
                      <span style={{ fontSize:11,fontWeight:600,padding:'2px 8px',borderRadius:99,background:e.status==='success'?'var(--green-bg)':'var(--red-bg)',color:e.status==='success'?'var(--green)':'var(--red)' }}>
                        {e.status === 'success' ? '✓ Succès' : '✗ Erreur'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
