import { useState, useEffect, useRef, useCallback } from 'react';
import { X, ZoomIn, ZoomOut, RotateCcw, ChevronLeft, ChevronRight, Download, Shield } from 'lucide-react';
import { downloadFile } from '../../services/api.js';

/* ── PDF.js lazy import ── */
async function loadPdfJs() {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();
  return pdfjs;
}

const IMAGE_EXTS  = ['jpg','jpeg','png','gif','webp','svg','bmp','ico'];
const VIDEO_EXTS  = ['mp4','webm','mov','avi'];
const AUDIO_EXTS  = ['mp3','wav','ogg','flac','aac','m4a'];
const PDF_EXT     = 'pdf';

function getExt(name = '') { return name.split('.').pop().toLowerCase(); }

function getPreviewType(name) {
  const e = getExt(name);
  if (e === PDF_EXT)            return 'pdf';
  if (IMAGE_EXTS.includes(e))   return 'image';
  if (VIDEO_EXTS.includes(e))   return 'video';
  if (AUDIO_EXTS.includes(e))   return 'audio';
  return 'none';
}

/* ── Watermark canvas overlay ── */
function WatermarkOverlay({ text = 'GhostVault · Confidentiel' }) {
  const ref = useRef();
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width  = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fillStyle   = '#a78bfa';
    ctx.font        = 'bold 22px Inter, sans-serif';
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(-Math.PI / 6);
    const step = 160;
    for (let x = -canvas.width; x < canvas.width; x += step) {
      for (let y = -canvas.height; y < canvas.height; y += 80) {
        ctx.fillText(text, x, y);
      }
    }
    ctx.restore();
  }, [text]);
  return (
    <canvas
      ref={ref}
      style={{ position:'absolute', inset:0, width:'100%', height:'100%', pointerEvents:'none', zIndex:2 }}
    />
  );
}

/* ── PDF Viewer ── */
function PdfViewer({ url, watermark }) {
  const canvasRef  = useRef();
  const [page,  setPage]  = useState(1);
  const [total, setTotal] = useState(0);
  const [zoom,  setZoom]  = useState(1.2);
  const [loading, setLoading] = useState(true);
  const pdfRef = useRef(null);

  const renderPage = useCallback(async (num, scale) => {
    if (!pdfRef.current) return;
    const pg     = await pdfRef.current.getPage(num);
    const vp     = pg.getViewport({ scale });
    const canvas = canvasRef.current;
    canvas.width  = vp.width;
    canvas.height = vp.height;
    await pg.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const pdfjs = await loadPdfJs();
        const pdf   = await pdfjs.getDocument(url).promise;
        if (cancelled) return;
        pdfRef.current = pdf;
        setTotal(pdf.numPages);
        await renderPage(1, zoom);
        setLoading(false);
      } catch(e) { console.error('PDF load error', e); setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [url]);

  useEffect(() => {
    if (pdfRef.current) renderPage(page, zoom);
  }, [page, zoom]);

  return (
    <div style={{display:'flex',flexDirection:'column',alignItems:'center',height:'100%',overflow:'hidden'}}>
      <div style={{display:'flex',alignItems:'center',gap:12,padding:'8px 16px',borderBottom:'1px solid var(--border)',width:'100%',flexShrink:0}}>
        <button className="btn-icon" onClick={()=>setZoom(z=>Math.max(0.5,z-0.2))}><ZoomOut size={15}/></button>
        <span style={{fontSize:13,color:'var(--text-sub)',minWidth:40,textAlign:'center'}}>{Math.round(zoom*100)}%</span>
        <button className="btn-icon" onClick={()=>setZoom(z=>Math.min(3,z+0.2))}><ZoomIn size={15}/></button>
        <button className="btn-icon" onClick={()=>setZoom(1.2)}><RotateCcw size={15}/></button>
        {total > 1 && (
          <>
            <div style={{height:16,width:1,background:'var(--border)',margin:'0 4px'}}/>
            <button className="btn-icon" disabled={page===1} onClick={()=>setPage(p=>p-1)}><ChevronLeft size={15}/></button>
            <span style={{fontSize:13,color:'var(--text-sub)'}}>{page} / {total}</span>
            <button className="btn-icon" disabled={page===total} onClick={()=>setPage(p=>p+1)}><ChevronRight size={15}/></button>
          </>
        )}
      </div>
      <div style={{flex:1,overflow:'auto',display:'flex',justifyContent:'center',padding:24,position:'relative'}}>
        {loading && <div style={{display:'flex',alignItems:'center',gap:8,color:'var(--text-muted)',marginTop:60}}><div className="spinner"/>Chargement du PDF...</div>}
        <div style={{position:'relative',display:'inline-block'}}>
          <canvas ref={canvasRef} style={{display:loading?'none':'block',boxShadow:'var(--shadow-lg)',borderRadius:4}}/>
          {watermark && !loading && <WatermarkOverlay/>}
        </div>
      </div>
    </div>
  );
}

/* ══ MAIN PREVIEW MODAL ══ */
export default function PreviewModal({ file, onClose, watermark = false }) {
  const [url,     setUrl]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const type = getPreviewType(file.name);

  useEffect(() => {
    if (!file.fileId) { setError("ID de fichier manquant."); setLoading(false); return; }
    downloadFile(file.fileId)
      .then(data => {
        const u = data.download_url ?? data.url ?? data.presigned_url ?? null;
        if (!u) throw new Error('URL introuvable dans la réponse');
        setUrl(u); setLoading(false);
      })
      .catch(e => { setError(e.message); setLoading(false); });
  }, [file.fileId]);

  /* keyboard close */
  useEffect(() => {
    const h = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const renderContent = () => {
    if (loading) return (
      <div style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',flex:1,gap:12,color:'var(--text-muted)'}}>
        <div className="spinner" style={{width:36,height:36}}/>
        <span>Récupération du fichier sécurisé...</span>
      </div>
    );
    if (error) return (
      <div style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',flex:1,gap:12,color:'var(--red)'}}>
        <Shield size={48} style={{opacity:.5}}/>
        <span>{error}</span>
      </div>
    );
    if (type === 'image') return (
      <div style={{flex:1,overflow:'auto',display:'flex',alignItems:'center',justifyContent:'center',padding:24,position:'relative'}}>
        <div style={{position:'relative',display:'inline-block'}}>
          <img src={url} alt={file.name} style={{maxWidth:'100%',maxHeight:'70vh',borderRadius:8,boxShadow:'var(--shadow-lg)'}}/>
          {watermark && <WatermarkOverlay/>}
        </div>
      </div>
    );
    if (type === 'pdf') return <PdfViewer url={url} watermark={watermark}/>;
    if (type === 'video') return (
      <div style={{flex:1,display:'flex',alignItems:'center',justifyContent:'center',padding:24}}>
        <video src={url} controls style={{maxWidth:'100%',maxHeight:'70vh',borderRadius:8}}/>
      </div>
    );
    if (type === 'audio') return (
      <div style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:20,padding:40}}>
        <div style={{width:80,height:80,background:'var(--bg-elevated)',borderRadius:'50%',display:'flex',alignItems:'center',justifyContent:'center',fontSize:36}}>🎵</div>
        <div style={{fontWeight:600}}>{file.name}</div>
        <audio src={url} controls style={{width:'100%',maxWidth:480}}/>
      </div>
    );
    return (
      <div style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:12,color:'var(--text-muted)'}}>
        <span style={{fontSize:48}}>📄</span>
        <span>Prévisualisation non disponible pour ce format.</span>
        <a href={url} download={file.name} className="btn btn-ghost btn-sm" style={{marginTop:8}}>
          <Download size={14}/>Télécharger
        </a>
      </div>
    );
  };

  return (
    <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div style={{
        background:'var(--bg-surface)', border:'1px solid var(--border)',
        borderRadius:'var(--radius-lg)', width:'90vw', maxWidth:960,
        height:'90vh', display:'flex', flexDirection:'column',
        boxShadow:'var(--shadow-lg)', animation:'fadeUp .25s ease',
      }}>
        <div style={{display:'flex',alignItems:'center',gap:12,padding:'14px 20px',borderBottom:'1px solid var(--border)',flexShrink:0}}>
          <span style={{fontSize:20}}>{type==='image'?'🖼️':type==='pdf'?'📕':type==='video'?'🎬':type==='audio'?'🎵':'📄'}</span>
          <span style={{fontWeight:600,fontSize:15,flex:1,minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{file.name}</span>
          {watermark && (
            <span style={{display:'flex',alignItems:'center',gap:4,fontSize:12,color:'var(--accent-lt)',background:'rgba(124,58,237,.15)',padding:'3px 8px',borderRadius:99}}>
              <Shield size={11}/>Protégé
            </span>
          )}
          {url && (
            <a href={url} download={file.name} className="btn-icon" title="Télécharger"><Download size={16}/></a>
          )}
          <button className="btn-icon" onClick={onClose}><X size={18}/></button>
        </div>
        {renderContent()}
      </div>
    </div>
  );
}
