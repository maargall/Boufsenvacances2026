import { useState, useEffect, useCallback } from "react";
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell
} from "recharts";

const STORAGE_KEY = "vacances_v5_data";
const OLD_KEYS = ["vacances_v4_data", "vacances_v3_data"];
const ADMIN_PASSWORD = "vacances2026";
const ADMIN_NAMES = ["admin", "administrateur"];

const DEMO_PROJECTS = [
  {
    id: "p1", name: "Les Boufs au Pays Basque", proposedBy: "Tristan & Loulou",
    pdf: null, pdfName: "",
    houses: [
      { id: "h1a", name: "La Villa à Ayherre", description: "15 couchages · 2 SDB · 5 133 € la semaine (342 €/pers.)", link: "https://www.airbnb.fr/rooms/25330095", images: [] },
      { id: "h1b", name: "La Maison à Tarnos", description: "7 chambres · 16 couchages · 3 SDB · 5 565 € la semaine (371 €/pers.)", link: "https://www.airbnb.fr/rooms/630434721375156117", images: [] },
    ],
  },
  {
    id: "p2", name: "Les Boufs en Aveyron", proposedBy: "Flo",
    pdf: null, pdfName: "",
    houses: [
      { id: "h2a", name: "Maison 1 — Aveyron", description: "8 chambres · 16 pers. · 3 SDB · 1 863 € / 6 nuits", link: "https://www.airbnb.fr/rooms/42729712?check_in=2026-08-02&check_out=2026-08-08&adults=15", images: [] },
      { id: "h2b", name: "Maison 2 — Aveyron", description: "6 chambres · 16 pers. · 2 SDB · 2 258 € / 6 nuits", link: "https://www.airbnb.fr/rooms/1044854671626318969?check_in=2026-08-02&check_out=2026-08-08&adults=15", images: [] },
      { id: "h2c", name: "Maison 3 — Aveyron", description: "3 608 € / 6 nuits", link: "", images: [] },
    ],
  },
  {
    id: "p3", name: "Vacances en Charente-Maritime", proposedBy: "Marielle et Tom",
    pdf: null, pdfName: "",
    houses: [
      { id: "h3a", name: "Villa Josanah", description: "Plaisirs et Farniente — Boisredon, Nouvelle-Aquitaine", link: "https://www.airbnb.fr/rooms/45094364?adults=13&check_in=2026-08-03&check_out=2026-08-09", images: [] },
    ],
  },
  {
    id: "p4", name: "Les Boufs dans le Lot", proposedBy: "Tristan et Louane",
    pdf: null, pdfName: "",
    houses: [
      { id: "h4a", name: "La Villa à Aujols", description: "Grande villa, Aujols, Occitanie — 15 personnes", link: "https://www.airbnb.com/rooms/44671361?adults=15&check_in=2026-08-01&check_out=2026-08-08", images: [] },
    ],
  },
  {
    id: "p5", name: "Les Boufs au Limousin", proposedBy: "À compléter",
    pdf: null, pdfName: "",
    houses: [{ id: "h5a", name: "Maison à compléter", description: "", link: "", images: [] }],
  },
  {
    id: "p6", name: "Les Boufs à Perpignan", proposedBy: "À compléter",
    pdf: null, pdfName: "",
    houses: [{ id: "h6a", name: "Maison à compléter", description: "", link: "", images: [] }],
  },
];

const PROJECT_COLORS = ["#E07B54", "#5B8DB8", "#6BAA75", "#C17BB0", "#D4A84B", "#7B9E87"];

// ─── DATABASE HELPERS ─────────────────────────────────────────────────────────
async function dbGet(key) {
  try {
    const res = await fetch(`/api/get-data?key=${encodeURIComponent(key)}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.value;
  } catch {
    return null;
  }
}

async function dbSet(key, value) {
  try {
    await fetch("/api/set-data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value }),
    });
  } catch {
    // silently fail
  }
}

// ─── PER-VOTER VOTE API ──────────────────────────────────────────────────────
async function fetchAllVotes() {
  try {
    const res = await fetch("/api/get-votes");
    if (!res.ok) return {};
    const data = await res.json();
    return data.allVotes || {};
  } catch {
    return {};
  }
}

async function fetchVoterVotes(voter) {
  try {
    const res = await fetch(`/api/get-votes?voter=${encodeURIComponent(voter)}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.votes;
  } catch {
    return null;
  }
}

async function saveVoterVotes(voter, votes) {
  try {
    await fetch("/api/set-vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ voter, votes }),
    });
  } catch {
    // silently fail
  }
}

async function deleteVoterVotes(voter) {
  try {
    await fetch("/api/delete-vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ voter }),
    });
  } catch {
    // silently fail
  }
}

function avg(arr) {
  const valid = arr.filter(v => v > 0);
  return valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : 0;
}
function getVotingVotes(allVotes) {
  return Object.fromEntries(Object.entries(allVotes).filter(([n]) => !ADMIN_NAMES.includes(n.toLowerCase())));
}
function getProjectScore(projectId, votes, project) {
  const scores = Object.values(votes).map(uv => {
    const pv = uv[projectId]; if (!pv) return null;
    const projAvg = avg([pv.lieu || 0, pv.activites || 0]);
    const houseAvgs = project.houses.map(h => { const hv = pv.houses?.[h.id]; if (!hv) return 0; return avg([hv.prix||0, hv.chambres||0, hv.cadre||0]); });
    return projAvg * 0.3 + Math.max(0, ...houseAvgs) * 0.7;
  }).filter(v => v !== null);
  return scores.length ? avg(scores) : 0;
}
function getUserProjectScore(pv, project) {
  if (!pv) return 0;
  const projAvg = avg([pv.lieu||0, pv.activites||0]);
  const houseAvgs = project.houses.map(h => { const hv = pv.houses?.[h.id]; if (!hv) return 0; return avg([hv.prix||0, hv.chambres||0, hv.cadre||0]); });
  return projAvg * 0.3 + Math.max(0, ...houseAvgs) * 0.7;
}

// ─── STAR RATING ─────────────────────────────────────────────────────────────
function StarRating({ value, onChange, size = 24 }) {
  const [hover, setHover] = useState(0);
  return (
    <div style={{ display: "flex", gap: 3 }}>
      {[1,2,3,4,5].map(s => (
        <button key={s} onClick={() => onChange(s)} onMouseEnter={() => setHover(s)} onMouseLeave={() => setHover(0)}
          style={{ background: "none", border: "none", cursor: "pointer", padding: 0, fontSize: size, lineHeight: 1,
            opacity: (hover||value)>=s?1:0.18, transform: (hover||value)>=s?"scale(1.1)":"scale(1)",
            transition: "all 0.12s", filter: (hover||value)>=s?"none":"grayscale(1)" }}>⭐</button>
      ))}
    </div>
  );
}

// ─── PDF MODAL ────────────────────────────────────────────────────────────────
function PdfModal({ pdf, pdfName, onClose }) {
  useEffect(() => { const h = e => e.key==="Escape"&&onClose(); window.addEventListener("keydown",h); return()=>window.removeEventListener("keydown",h); }, [onClose]);
  return (
    <div onClick={onClose} style={{ position:"fixed",inset:0,zIndex:2000,background:"rgba(0,0,0,0.85)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"flex-start",padding:"20px 16px" }}>
      <div onClick={e=>e.stopPropagation()} style={{ width:"100%",maxWidth:900,background:"#fff",borderRadius:16,overflow:"hidden",display:"flex",flexDirection:"column",maxHeight:"calc(100vh - 40px)",boxShadow:"0 20px 60px rgba(0,0,0,0.5)" }}>
        <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",padding:"14px 20px",borderBottom:"1px solid #eee",background:"#fafafa",flexShrink:0 }}>
          <div style={{ display:"flex",alignItems:"center",gap:10 }}>
            <span style={{ fontSize:20 }}>📄</span>
            <span style={{ fontWeight:700,color:"#333",fontSize:14,fontFamily:"'Lora',serif" }}>{pdfName}</span>
          </div>
          <div style={{ display:"flex",gap:8 }}>
            <a href={pdf} download={pdfName} style={{ padding:"6px 14px",background:"#E07B54",border:"none",borderRadius:8,color:"#fff",fontSize:12,fontWeight:600,textDecoration:"none",display:"flex",alignItems:"center",gap:5 }}>⬇️ Télécharger</a>
            <button onClick={onClose} style={{ padding:"6px 14px",background:"#f0f0f0",border:"none",borderRadius:8,color:"#666",fontSize:12,fontWeight:600,cursor:"pointer" }}>✕ Fermer</button>
          </div>
        </div>
        <iframe src={pdf} title={pdfName} style={{ flex:1,border:"none",minHeight:"70vh",width:"100%" }} />
      </div>
    </div>
  );
}

// ─── PDF UPLOAD ───────────────────────────────────────────────────────────────
function PdfUpload({ pdf, pdfName, onChange, color }) {
  const handleFile = e => { const f=e.target.files?.[0]; if(!f)return; const r=new FileReader(); r.onload=ev=>onChange({pdf:ev.target.result,pdfName:f.name}); r.readAsDataURL(f); };
  if (pdf) return (
    <div style={{ display:"flex",alignItems:"center",gap:10,padding:"10px 14px",background:`${color}10`,border:`1.5px solid ${color}30`,borderRadius:10 }}>
      <span style={{ fontSize:20 }}>📄</span>
      <span style={{ flex:1,fontSize:13,fontWeight:600,color:"#333",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>{pdfName}</span>
      <button onClick={()=>onChange({pdf:null,pdfName:""})} style={{ background:"#fff0f0",border:"1px solid #fcc",borderRadius:6,color:"#e05",padding:"3px 10px",cursor:"pointer",fontSize:12 }}>✕</button>
    </div>
  );
  return (
    <label style={{ display:"flex",alignItems:"center",gap:10,padding:"10px 14px",border:"2px dashed #ddd",borderRadius:10,cursor:"pointer",background:"#fafafa",color:"#aaa",fontSize:13,transition:"all 0.2s" }}
      onMouseEnter={e=>e.currentTarget.style.borderColor=color} onMouseLeave={e=>e.currentTarget.style.borderColor="#ddd"}>
      <span style={{ fontSize:20 }}>📎</span>
      <span>Joindre une <span style={{ color,fontWeight:600,textDecoration:"underline" }}>présentation PDF</span></span>
      <input type="file" accept=".pdf" style={{ display:"none" }} onChange={handleFile} />
    </label>
  );
}

// ─── MULTI IMAGE UPLOAD ───────────────────────────────────────────────────────
function MultiImageUpload({ images=[], onChange, color="#E07B54" }) {
  const [lightbox, setLightbox] = useState(null);
  const [dragging, setDragging] = useState(false);
  const handleFiles = files => {
    const rem = 6-images.length; const top = Array.from(files).slice(0,rem); let loaded=[];
    if(!top.length)return;
    top.forEach(f=>{const r=new FileReader();r.onload=ev=>{loaded.push(ev.target.result);if(loaded.length===top.length)onChange([...images,...loaded]);};r.readAsDataURL(f);});
  };
  return (
    <div>
      {images.length>0&&<div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(90px,1fr))",gap:8,marginBottom:10 }}>
        {images.map((src,i)=>(
          <div key={i} style={{ position:"relative",aspectRatio:"4/3",borderRadius:10,overflow:"hidden",cursor:"pointer",border:"1.5px solid #eee" }}>
            <img src={src} alt="" onClick={()=>setLightbox(i)} style={{ width:"100%",height:"100%",objectFit:"cover",display:"block",transition:"transform 0.2s" }} onMouseEnter={e=>e.target.style.transform="scale(1.05)"} onMouseLeave={e=>e.target.style.transform="scale(1)"} />
            <button onClick={e=>{e.stopPropagation();onChange(images.filter((_,idx)=>idx!==i));}} style={{ position:"absolute",top:4,right:4,background:"rgba(0,0,0,0.55)",color:"#fff",border:"none",borderRadius:"50%",width:22,height:22,cursor:"pointer",fontSize:12,display:"flex",alignItems:"center",justifyContent:"center" }}>✕</button>
          </div>
        ))}
      </div>}
      {images.length<6&&<label onDragEnter={()=>setDragging(true)} onDragLeave={()=>setDragging(false)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();setDragging(false);handleFiles(e.dataTransfer.files);}}
        style={{ display:"flex",alignItems:"center",justifyContent:"center",gap:10,border:`2px dashed ${dragging?color:"#ddd"}`,borderRadius:10,padding:"12px 16px",cursor:"pointer",background:dragging?`${color}08`:"#fafafa",transition:"all 0.2s",color:dragging?color:"#aaa",fontSize:13,fontWeight:500 }}>
        <span style={{ fontSize:20 }}>🖼️</span>
        <span>Glisser ou <span style={{ color,textDecoration:"underline" }}>choisir des photos</span> <span style={{ color:"#ccc",fontWeight:400 }}>({images.length}/6)</span></span>
        <input type="file" accept="image/*" multiple style={{ display:"none" }} onChange={e=>handleFiles(e.target.files)} />
      </label>}
      {lightbox!==null&&<div onClick={()=>setLightbox(null)} style={{ position:"fixed",inset:0,zIndex:1000,background:"rgba(0,0,0,0.88)",display:"flex",alignItems:"center",justifyContent:"center" }}>
        <button onClick={()=>setLightbox(l=>Math.max(0,l-1))} style={lbBtn}>‹</button>
        <img src={images[lightbox]} alt="" onClick={e=>e.stopPropagation()} style={{ maxWidth:"80vw",maxHeight:"80vh",objectFit:"contain",borderRadius:12 }} />
        <button onClick={()=>setLightbox(l=>Math.min(images.length-1,l+1))} style={lbBtn}>›</button>
        <div style={{ position:"absolute",top:18,right:22,color:"#fff",fontSize:22,cursor:"pointer" }} onClick={()=>setLightbox(null)}>✕</div>
        <div style={{ position:"absolute",bottom:18,color:"rgba(255,255,255,0.5)",fontSize:13 }}>{lightbox+1}/{images.length}</div>
      </div>}
    </div>
  );
}
const lbBtn = { background:"rgba(255,255,255,0.12)",border:"none",color:"#fff",fontSize:36,cursor:"pointer",borderRadius:"50%",width:52,height:52,display:"flex",alignItems:"center",justifyContent:"center",margin:"0 12px" };

// ─── IMAGE GALLERY ────────────────────────────────────────────────────────────
function ImageGallery({ images=[], color }) {
  const [active, setActive] = useState(0);
  const [lightbox, setLightbox] = useState(null);
  if(!images.length)return null;
  return (
    <div>
      <div style={{ position:"relative",borderRadius:"12px 12px 0 0",overflow:"hidden",background:"#f0f0f0",cursor:"zoom-in" }} onClick={()=>setLightbox(active)}>
        <img src={images[active]} alt="" style={{ width:"100%",height:200,objectFit:"cover",display:"block",transition:"transform 0.3s" }} onMouseEnter={e=>e.target.style.transform="scale(1.03)"} onMouseLeave={e=>e.target.style.transform="scale(1)"} />
        {images.length>1&&<div style={{ position:"absolute",bottom:10,right:12,background:"rgba(0,0,0,0.45)",color:"#fff",fontSize:11,borderRadius:20,padding:"3px 10px" }}>{active+1}/{images.length}</div>}
      </div>
      {images.length>1&&<div style={{ display:"flex",gap:4,padding:"6px 0 0" }}>
        {images.map((src,i)=><div key={i} onClick={()=>setActive(i)} style={{ flex:1,height:44,borderRadius:6,overflow:"hidden",cursor:"pointer",outline:active===i?`2.5px solid ${color}`:"2px solid transparent",transition:"outline 0.15s" }}><img src={src} alt="" style={{ width:"100%",height:"100%",objectFit:"cover",display:"block" }} /></div>)}
      </div>}
      {lightbox!==null&&<div onClick={()=>setLightbox(null)} style={{ position:"fixed",inset:0,zIndex:1000,background:"rgba(0,0,0,0.88)",display:"flex",alignItems:"center",justifyContent:"center" }}>
        <button onClick={e=>{e.stopPropagation();setLightbox(l=>Math.max(0,l-1));}} style={lbBtn}>‹</button>
        <img src={images[lightbox]} alt="" onClick={e=>e.stopPropagation()} style={{ maxWidth:"80vw",maxHeight:"80vh",objectFit:"contain",borderRadius:12 }} />
        <button onClick={e=>{e.stopPropagation();setLightbox(l=>Math.min(images.length-1,l+1));}} style={lbBtn}>›</button>
        <div style={{ position:"absolute",top:18,right:22,color:"#fff",fontSize:22,cursor:"pointer" }} onClick={()=>setLightbox(null)}>✕</div>
        <div style={{ position:"absolute",bottom:18,color:"rgba(255,255,255,0.5)",fontSize:13 }}>{lightbox+1}/{images.length}</div>
      </div>}
    </div>
  );
}

// ─── HOUSE VOTE CARD ──────────────────────────────────────────────────────────
function HouseVoteCard({ house, vote, onChange, color }) {
  const [local, setLocal] = useState(vote||{prix:0,chambres:0,cadre:0,coeur:false,commentaire:""});
  useEffect(()=>setLocal(vote||{prix:0,chambres:0,cadre:0,coeur:false,commentaire:""}),[vote]);
  const update = (f,v) => { const n={...local,[f]:v}; setLocal(n); onChange(n); };
  const filled = [local.prix,local.chambres,local.cadre].filter(v=>v>0).length;
  const images = house.images?.length?house.images:(house.photoBase64?[house.photoBase64]:house.photoUrl?[house.photoUrl]:[]);
  return (
    <div style={{ background:"#fff",border:`1.5px solid ${color}30`,borderRadius:14,overflow:"hidden",boxShadow:"0 2px 12px rgba(0,0,0,0.06)" }}>
      <ImageGallery images={images} color={color} />
      <div style={{ padding:"20px 22px" }}>
        <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14 }}>
          <div>
            <div style={{ fontWeight:700,color:"#1a1a1a",fontSize:15,fontFamily:"'Lora',Georgia,serif" }}>{house.name}</div>
            <div style={{ color:"#888",fontSize:12,marginTop:2 }}>{house.description}</div>
            {house.link&&<a href={house.link} target="_blank" rel="noopener noreferrer" style={{ display:"inline-flex",alignItems:"center",gap:4,marginTop:4,color,fontSize:12,textDecoration:"none",fontWeight:500 }}>🔗 <span style={{ textDecoration:"underline" }}>Voir l'annonce</span></a>}
          </div>
          <button onClick={()=>update("coeur",!local.coeur)} style={{ background:local.coeur?`${color}15`:"#f5f5f5",border:`1.5px solid ${local.coeur?color:"#ddd"}`,borderRadius:20,padding:"4px 12px",cursor:"pointer",color:local.coeur?color:"#999",fontSize:13,fontWeight:600,transition:"all 0.2s",whiteSpace:"nowrap" }}>
            {local.coeur?"💖 Coup de cœur":"🤍 Coup de cœur"}
          </button>
        </div>
        <div style={{ height:2,background:"#f0f0f0",borderRadius:2,marginBottom:16 }}>
          <div style={{ height:"100%",width:`${Math.round((filled/3)*100)}%`,background:color,borderRadius:2,transition:"width 0.3s" }} />
        </div>
        {[{id:"prix",label:"💰 Prix",hint:"1 = trop cher · 5 = parfait"},{id:"chambres",label:"🛏️ Chambres",hint:"1 = insuffisant · 5 = idéal"},{id:"cadre",label:"🌿 Cadre",hint:"1 = banal · 5 = magnifique"}].map(c=>(
          <div key={c.id} style={{ marginBottom:12 }}>
            <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4 }}>
              <span style={{ fontSize:13,fontWeight:600,color:"#333" }}>{c.label}</span>
              <span style={{ fontSize:11,color:"#aaa" }}>{c.hint}</span>
            </div>
            <StarRating value={local[c.id]||0} onChange={v=>update(c.id,v)} size={22} />
          </div>
        ))}
        <textarea placeholder="Remarques sur cette maison..." value={local.commentaire||""} onChange={e=>update("commentaire",e.target.value)}
          style={{ marginTop:14,width:"100%",background:"#fafafa",border:"1.5px solid #eee",borderRadius:8,color:"#333",padding:"9px 12px",fontSize:13,resize:"vertical",fontFamily:"inherit",minHeight:54,boxSizing:"border-box",outline:"none" }} />
      </div>
    </div>
  );
}

// ─── PROJECT VOTE CARD (full) ─────────────────────────────────────────────────
function ProjectVoteCard({ project, userVote, onChange, color }) {
  const [activeHouse, setActiveHouse] = useState(0);
  const [local, setLocal] = useState(userVote||{lieu:0,activites:0,houses:{}});
  const [pdfOpen, setPdfOpen] = useState(false);
  useEffect(()=>setLocal(userVote||{lieu:0,activites:0,houses:{}}),[userVote]);
  const updP = (f,v)=>{const n={...local,[f]:v};setLocal(n);onChange(n);};
  const updH = (hid,v)=>{const n={...local,houses:{...local.houses,[hid]:v}};setLocal(n);onChange(n);};
  const projFilled=[local.lieu,local.activites].filter(v=>v>0).length;
  return (
    <div style={{ background:"#fff",borderRadius:20,boxShadow:"0 4px 24px rgba(0,0,0,0.08)",overflow:"hidden",border:`1.5px solid ${color}25` }}>
      {pdfOpen&&project.pdf&&<PdfModal pdf={project.pdf} pdfName={project.pdfName} onClose={()=>setPdfOpen(false)} />}
      <div style={{ borderLeft:`5px solid ${color}`,padding:"22px 26px",background:`${color}08` }}>
        <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start" }}>
          <div>
            <h3 style={{ margin:0,fontFamily:"'Lora',Georgia,serif",fontSize:20,color:"#1a1a1a",fontWeight:700 }}>{project.name}</h3>
            <div style={{ color:"#999",fontSize:12,marginTop:3 }}>proposé par <span style={{ color,fontWeight:600 }}>{project.proposedBy}</span> · {project.houses.length} maison{project.houses.length>1?"s":""}</div>
          </div>
          <div style={{ display:"flex",flexDirection:"column",alignItems:"flex-end",gap:8 }}>
            <div style={{ background:"#fff",border:`1.5px solid ${color}40`,borderRadius:20,padding:"4px 14px",fontSize:12,color,fontWeight:700 }}>{projFilled}/2 remplis</div>
            {project.pdf&&<button onClick={()=>setPdfOpen(true)} style={{ display:"flex",alignItems:"center",gap:6,background:"#fff",border:`1.5px solid ${color}50`,borderRadius:20,padding:"5px 14px",cursor:"pointer",color,fontSize:12,fontWeight:700,fontFamily:"inherit",transition:"all 0.2s" }}
              onMouseEnter={e=>e.currentTarget.style.background=`${color}10`} onMouseLeave={e=>e.currentTarget.style.background="#fff"}>📄 Voir la présentation</button>}
          </div>
        </div>
        <div style={{ display:"flex",gap:28,marginTop:18,flexWrap:"wrap" }}>
          {[{id:"lieu",label:"📍 Lieu",hint:"1 = bof · 5 = parfait"},{id:"activites",label:"🏄 Activités",hint:"1 = peu · 5 = top"}].map(c=>(
            <div key={c.id}>
              <div style={{ fontSize:12,fontWeight:600,color:"#555",marginBottom:5 }}>{c.label} <span style={{ color:"#bbb",fontWeight:400 }}>{c.hint}</span></div>
              <StarRating value={local[c.id]||0} onChange={v=>updP(c.id,v)} size={24} />
            </div>
          ))}
        </div>
      </div>
      {project.houses.length>1&&<div style={{ display:"flex",borderBottom:"1.5px solid #f0f0f0",background:"#fafafa" }}>
        {project.houses.map((h,i)=><button key={h.id} onClick={()=>setActiveHouse(i)} style={{ flex:1,padding:"11px 8px",border:"none",cursor:"pointer",background:activeHouse===i?"#fff":"transparent",color:activeHouse===i?color:"#999",fontWeight:activeHouse===i?700:400,fontSize:13,fontFamily:"inherit",borderBottom:activeHouse===i?`2.5px solid ${color}`:"2.5px solid transparent",transition:"all 0.15s" }}>Maison {i+1}</button>)}
      </div>}
      <div style={{ padding:"20px 22px" }}>
        <HouseVoteCard house={project.houses[activeHouse]} vote={local.houses?.[project.houses[activeHouse].id]} onChange={v=>updH(project.houses[activeHouse].id,v)} color={color} />
      </div>
    </div>
  );
}

// ─── RESULTS VIEW ────────────────────────────────────────────────────────────
function ResultsView({ allVotes, projects, userName }) {
  const votingVotes = getVotingVotes(allVotes);
  const [activeTab, setActiveTab] = useState("general");
  const [pdfOpen, setPdfOpen] = useState(null);
  const hasVotes = Object.keys(votingVotes).length > 0;
  const myVote = votingVotes[userName];
  const hasMyVote = !!myVote && Object.keys(myVote).length > 0;

  const scored = projects.map((p,i) => ({
    ...p, color: PROJECT_COLORS[i%PROJECT_COLORS.length],
    score: getProjectScore(p.id, votingVotes, p),
    myScore: getUserProjectScore(myVote?.[p.id], p),
    voterCount: Object.values(votingVotes).filter(uv=>uv[p.id]).length,
  })).sort((a,b)=>b.score-a.score);

  const mySorted = [...scored].sort((a,b)=>b.myScore-a.myScore);

  const radarData = ["lieu","activites","prix","chambres","cadre"].map(key => {
    const entry = { subject:{lieu:"Lieu",activites:"Activités",prix:"Prix",chambres:"Chambres",cadre:"Cadre"}[key] };
    scored.forEach(p => {
      const vals = Object.values(votingVotes).map(uv => {
        const pv=uv[p.id]; if(!pv)return 0;
        if(key==="lieu")return pv.lieu||0; if(key==="activites")return pv.activites||0;
        return avg(p.houses.map(h=>pv.houses?.[h.id]?.[key]||0));
      });
      entry[p.name]=parseFloat(avg(vals).toFixed(2));
    });
    return entry;
  });

  const barDataGeneral = scored.map(p=>({ name: p.name, Score: parseFloat(p.score.toFixed(2)), color: p.color }));
  const barDataMine = mySorted.map(p=>({ name: p.name, Score: parseFloat(p.myScore.toFixed(2)), color: p.color }));

  const getCoeursForProject = (projectId, votes) => {
    let total = 0;
    Object.values(votes).forEach(uv => {
      const pv = uv[projectId]; if (!pv) return;
      projects.find(p=>p.id===projectId)?.houses.forEach(h => {
        if (pv.houses?.[h.id]?.coeur) total++;
      });
    });
    return total;
  };

  const PodiumList = ({ list, scoreKey, votes }) => (
    <div style={{ display:"flex",flexDirection:"column",gap:12 }}>
      {list.map((p,i) => {
        const coeurs = getCoeursForProject(p.id, votes);
        return (
        <div key={p.id} style={{ display:"flex",alignItems:"center",gap:14,background:"#fff",border:`1.5px solid ${p.color}30`,borderRadius:16,padding:"16px 20px",boxShadow:i===0?`0 4px 20px ${p.color}20`:"0 2px 8px rgba(0,0,0,0.05)",borderLeft:`5px solid ${p.color}` }}>
          <div style={{ fontSize:i===0?34:22,minWidth:40,textAlign:"center" }}>{i===0?"🥇":i===1?"🥈":i===2?"🥉":`#${i+1}`}</div>
          <div style={{ flex:1 }}>
            <div style={{ fontFamily:"'Lora',Georgia,serif",fontWeight:700,fontSize:16,color:"#1a1a1a" }}>{p.name}</div>
            <div style={{ fontSize:12,color:"#999",marginTop:2,display:"flex",alignItems:"center",gap:8,flexWrap:"wrap" }}>
              <span>par {p.proposedBy}</span>
              {scoreKey==="score"&&<span>· {p.voterCount} vote{p.voterCount!==1?"s":""}</span>}
              {coeurs>0&&<span style={{ color:"#e05a7a",fontWeight:700 }}>· {'💖'.repeat(Math.min(coeurs,5))} {coeurs} coup{coeurs>1?"s":""} de cœur</span>}
            </div>
          </div>
          {p.pdf&&<button onClick={()=>setPdfOpen({pdf:p.pdf,pdfName:p.pdfName})} style={{ background:`${p.color}12`,border:`1.5px solid ${p.color}40`,borderRadius:20,padding:"4px 12px",cursor:"pointer",color:p.color,fontSize:11,fontWeight:700,fontFamily:"inherit",whiteSpace:"nowrap" }}>📄 Présentation</button>}
          <div style={{ textAlign:"right",minWidth:60 }}>
            <div style={{ fontSize:26,fontWeight:800,color:p.color,fontFamily:"'Lora',serif" }}>{(scoreKey==="score"?p.score:p.myScore).toFixed(1)}</div>
            <div style={{ fontSize:11,color:"#bbb" }}>/ 5</div>
          </div>
          <div style={{ width:60,height:5,background:"#f0f0f0",borderRadius:3 }}>
            <div style={{ height:"100%",width:`${((scoreKey==="score"?p.score:p.myScore)/5)*100}%`,background:p.color,borderRadius:3 }} />
          </div>
        </div>
      );})}
    </div>
  );

  const CustomXTick = ({ x, y, payload }) => (
    <g transform={`translate(${x},${y})`}>
      <text x={0} y={0} dy={12} textAnchor="end" fill="#666" fontSize={12} transform="rotate(-35)">{payload.value}</text>
    </g>
  );

  const BarSection = ({ data, title, color="#E07B54" }) => (
    <div style={{ background:"#fff",borderRadius:16,padding:"20px 20px 10px",boxShadow:"0 2px 12px rgba(0,0,0,0.06)",marginBottom:16 }}>
      <div style={{ fontFamily:"'Lora',serif",fontWeight:700,fontSize:15,color:"#333",marginBottom:16 }}>{title}</div>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ top:10,right:10,left:-10,bottom:60 }} barCategoryGap="30%">
          <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f5" />
          <XAxis dataKey="name" tick={<CustomXTick/>} interval={0} />
          <YAxis domain={[0,5]} tick={{ fill:"#ccc",fontSize:11 }} />
          <Tooltip contentStyle={{ borderRadius:10,border:"1px solid #eee",fontSize:13 }} formatter={v=>[v+" / 5","Score"]} />
          <Bar dataKey="Score" radius={[6,6,0,0]} label={{ position:"top",fill:"#888",fontSize:12 }}>
            {data.map((d,i)=><Cell key={i} fill={d.color||color} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );

  return (
    <div>
      {pdfOpen&&<PdfModal pdf={pdfOpen.pdf} pdfName={pdfOpen.pdfName} onClose={()=>setPdfOpen(null)} />}

      <div style={{ display:"flex",gap:8,marginBottom:28,flexWrap:"wrap" }}>
        {[["general","🌍 Résultats généraux"],["mine","👤 Mes votes"],["radar","🕸️ Radar"],["barres","📊 Comparatif"]].map(([id,label])=>(
          <button key={id} onClick={()=>setActiveTab(id)} style={{ padding:"9px 20px",borderRadius:30,border:`1.5px solid ${activeTab===id?"#E07B54":"#ddd"}`,background:activeTab===id?"#E07B54":"#fff",color:activeTab===id?"#fff":"#666",cursor:"pointer",fontFamily:"inherit",fontWeight:600,fontSize:13,transition:"all 0.2s" }}>{label}</button>
        ))}
      </div>

      {!hasVotes&&<div style={{ textAlign:"center",color:"#bbb",padding:60,fontSize:15 }}>Aucun vote pour l'instant ✨</div>}

      {hasVotes&&activeTab==="general"&&(
        <div>
          <div style={{ background:`#E07B5408`,border:"1.5px solid #E07B5420",borderRadius:14,padding:"14px 18px",marginBottom:20,fontSize:13,color:"#888" }}>
            Classement basé sur <b style={{ color:"#333" }}>{Object.keys(votingVotes).length} votant{Object.keys(votingVotes).length>1?"s":""}</b> — score = meilleure maison ×70% + destination ×30%
          </div>
          <PodiumList list={scored} scoreKey="score" votes={votingVotes} />
        </div>
      )}

      {activeTab==="mine"&&(
        <div>
          {!hasMyVote ? (
            <div style={{ textAlign:"center",color:"#bbb",padding:60,background:"#fff",borderRadius:20 }}>
              Tu n'as pas encore voté — va dans l'onglet <b>Voter</b> pour noter les projets !
            </div>
          ) : (
            <div>
              <div style={{ background:"#5B8DB808",border:"1.5px solid #5B8DB820",borderRadius:14,padding:"14px 18px",marginBottom:20,fontSize:13,color:"#888" }}>
                Voici ton classement personnel, <b style={{ color:"#333" }}>{userName}</b> — basé uniquement sur tes notes.
              </div>
              <PodiumList list={mySorted} scoreKey="myScore" votes={myVote ? {me: myVote} : {}} />
              {(() => {
                const comments = projects.flatMap(p => p.houses.map(h => {
                  const hv = myVote?.[p.id]?.houses?.[h.id]; if(!hv?.commentaire)return null;
                  const pi=projects.indexOf(p);
                  return { voter:userName, house:h.name, proj:p.name, commentaire:hv.commentaire, coeur:hv.coeur, color:PROJECT_COLORS[pi%PROJECT_COLORS.length] };
                }).filter(Boolean));
                if(!comments.length)return null;
                return (
                  <div style={{ marginTop:24 }}>
                    <div style={{ fontFamily:"'Lora',serif",fontSize:16,color:"#333",marginBottom:12,fontWeight:700 }}>💬 Tes commentaires</div>
                    {comments.map((c,i)=>(
                      <div key={i} style={{ background:"#fff",border:"1px solid #eee",borderRadius:12,padding:"12px 16px",marginBottom:8,borderLeft:`3px solid ${c.color}` }}>
                        <div style={{ fontSize:12,color:"#aaa",marginBottom:4 }}>{c.house} — {c.proj}{c.coeur?" 💖":""}</div>
                        <div style={{ fontSize:14,color:"#555",fontStyle:"italic" }}>"{c.commentaire}"</div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {hasVotes&&activeTab==="radar"&&(
        <div style={{ background:"#fff",borderRadius:20,padding:24,boxShadow:"0 2px 12px rgba(0,0,0,0.06)" }}>
          <ResponsiveContainer width="100%" height={380}>
            <RadarChart data={radarData}>
              <PolarGrid stroke="#f0f0f0" />
              <PolarAngleAxis dataKey="subject" tick={{ fill:"#888",fontSize:13 }} />
              <PolarRadiusAxis domain={[0,5]} tick={{ fill:"#ccc",fontSize:10 }} />
              {scored.map(p=><Radar key={p.id} name={p.name} dataKey={p.name} stroke={p.color} fill={p.color} fillOpacity={0.12} strokeWidth={2} />)}
              <Tooltip contentStyle={{ borderRadius:10,border:"1px solid #eee",fontSize:12 }} />
            </RadarChart>
          </ResponsiveContainer>
          <div style={{ display:"flex",flexWrap:"wrap",gap:10,justifyContent:"center",marginTop:8 }}>
            {scored.map(p=><div key={p.id} style={{ display:"flex",alignItems:"center",gap:5,fontSize:12,color:"#555" }}><div style={{ width:12,height:12,borderRadius:3,background:p.color }}></div>{p.name}</div>)}
          </div>
        </div>
      )}

      {hasVotes&&activeTab==="barres"&&(
        <div>
          <BarSection data={barDataGeneral} title="📊 Scores généraux (tous votants)" />
          {hasMyVote&&<BarSection data={barDataMine} title={`👤 Mes scores (${userName})`} />}
        </div>
      )}

      {hasVotes&&activeTab==="general"&&(()=>{
        const all = Object.entries(votingVotes).flatMap(([voter,votes])=>
          Object.entries(votes).flatMap(([pid,pv])=>{
            const proj=projects.find(p=>p.id===pid); if(!proj)return[];
            return proj.houses.map(h=>{const hv=pv.houses?.[h.id];if(!hv?.commentaire)return null;const pi=projects.indexOf(proj);return{voter,house:h.name,proj:proj.name,commentaire:hv.commentaire,coeur:hv.coeur,color:PROJECT_COLORS[pi%PROJECT_COLORS.length]};}).filter(Boolean);
          })
        );
        if(!all.length)return null;
        return (
          <div style={{ marginTop:32 }}>
            <div style={{ fontFamily:"'Lora',serif",fontSize:18,color:"#333",marginBottom:14,fontWeight:700 }}>💬 Tous les commentaires</div>
            {all.map((c,i)=>(
              <div key={i} style={{ background:"#fff",border:"1px solid #eee",borderRadius:12,padding:"12px 16px",marginBottom:8,borderLeft:`3px solid ${c.color}` }}>
                <div style={{ fontSize:12,color:"#aaa",marginBottom:4 }}><b style={{ color:"#555" }}>{c.voter}</b> sur {c.house} ({c.proj}){c.coeur?" 💖":""}</div>
                <div style={{ fontSize:14,color:"#555",fontStyle:"italic" }}>"{c.commentaire}"</div>
              </div>
            ))}
          </div>
        );
      })()}
    </div>
  );
}

// ─── HOUSE FIELDS (admin) ─────────────────────────────────────────────────────
function HouseFields({ house, onChange, color, index, onRemove, canRemove }) {
  const upd=(f,v)=>onChange({...house,[f]:v});
  return (
    <div style={{ background:"#fafafa",border:"1.5px solid #eee",borderRadius:12,padding:"16px",marginBottom:12 }}>
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10 }}>
        <span style={{ fontWeight:700,color:"#555",fontSize:13 }}>Maison {index+1}</span>
        {canRemove&&<button onClick={onRemove} style={{ fontSize:12,color:"#e05",background:"none",border:"none",cursor:"pointer" }}>✕ Retirer</button>}
      </div>
      <div style={{ display:"grid",gridTemplateColumns:"1fr 1.4fr",gap:8,marginBottom:8 }}>
        <input value={house.name} onChange={e=>upd("name",e.target.value)} placeholder={`Maison ${index+1} — nom`} style={inputStyle} />
        <input value={house.description} onChange={e=>upd("description",e.target.value)} placeholder="Description courte" style={inputStyle} />
      </div>
      <div style={{ marginBottom:10 }}>
        <input value={house.link||""} onChange={e=>upd("link",e.target.value)} placeholder="🔗 Lien annonce (Airbnb…)" style={inputStyle} />
      </div>
      <label style={labelStyle}>Photos (max 6)</label>
      <MultiImageUpload images={house.images||[]} onChange={imgs=>upd("images",imgs)} color={color} />
    </div>
  );
}

// ─── ADMIN VIEW ───────────────────────────────────────────────────────────────
function AdminView({ projects, setProjects, allVotes, setAllVotes, onSave, onDeleteVoter, onDeleteAllVotes }) {
  const [unlocked, setUnlocked] = useState(false);
  const [pass, setPass] = useState("");
  const [editingProject, setEditingProject] = useState(null);
  const emptyHouse = ()=>({id:`h_${Date.now()}_${Math.random().toString(36).slice(2)}`,name:"",description:"",link:"",images:[]});
  const [newProj, setNewProj] = useState({name:"",proposedBy:"",pdf:null,pdfName:"",houses:[emptyHouse()]});

  const addProject = () => {
    if(!newProj.name.trim()||!newProj.proposedBy.trim())return;
    const proj={...newProj,id:`p_${Date.now()}`,houses:newProj.houses.filter(h=>h.name.trim())};
    if(!proj.houses.length){alert("Ajoute au moins une maison.");return;}
    const updated=[...projects,proj]; setProjects(updated); onSave(allVotes,updated);
    setNewProj({name:"",proposedBy:"",pdf:null,pdfName:"",houses:[emptyHouse()]});
  };

  if(!unlocked)return(
    <div style={{ maxWidth:380,margin:"60px auto",textAlign:"center" }}>
      <div style={{ fontSize:48,marginBottom:12 }}>🔐</div>
      <h2 style={{ fontFamily:"'Lora',serif",marginBottom:20 }}>Administration</h2>
      <input type="password" value={pass} onChange={e=>setPass(e.target.value)} onKeyDown={e=>e.key==="Enter"&&pass===ADMIN_PASSWORD&&setUnlocked(true)} placeholder="Mot de passe..." style={{ width:"100%",padding:"12px 16px",borderRadius:10,border:"1.5px solid #ddd",fontSize:15,fontFamily:"inherit",marginBottom:10 }} />
      <button onClick={()=>pass===ADMIN_PASSWORD&&setUnlocked(true)} style={{ width:"100%",padding:12,background:"#E07B54",border:"none",borderRadius:10,color:"#fff",fontWeight:700,fontSize:15,cursor:"pointer",fontFamily:"inherit" }}>Entrer</button>
      {pass&&pass!==ADMIN_PASSWORD&&<p style={{ color:"#e05",fontSize:13,marginTop:8 }}>Mot de passe incorrect</p>}
    </div>
  );

  return (
    <div style={{ maxWidth:700,margin:"0 auto" }}>
      <div style={{ background:"#fff",borderRadius:20,padding:28,boxShadow:"0 2px 16px rgba(0,0,0,0.07)",marginBottom:28 }}>
        <h3 style={{ fontFamily:"'Lora',serif",margin:"0 0 20px",fontSize:20 }}>➕ Ajouter un projet</h3>
        <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:14 }}>
          <div><label style={labelStyle}>Nom du projet</label><input value={newProj.name} onChange={e=>setNewProj(p=>({...p,name:e.target.value}))} placeholder="ex: Les Boufs en Bretagne" style={inputStyle} /></div>
          <div><label style={labelStyle}>Proposé par</label><input value={newProj.proposedBy} onChange={e=>setNewProj(p=>({...p,proposedBy:e.target.value}))} placeholder="Prénom(s)" style={inputStyle} /></div>
        </div>
        <div style={{ marginBottom:18 }}>
          <label style={labelStyle}>Présentation PDF</label>
          <PdfUpload pdf={newProj.pdf} pdfName={newProj.pdfName} color="#E07B54" onChange={({pdf,pdfName})=>setNewProj(p=>({...p,pdf,pdfName}))} />
        </div>
        <label style={{ ...labelStyle,marginBottom:10 }}>Maisons (1 à 3)</label>
        {newProj.houses.map((h,i)=><HouseFields key={h.id} house={h} index={i} color="#E07B54" canRemove={newProj.houses.length>1} onRemove={()=>setNewProj(p=>({...p,houses:p.houses.filter((_,idx)=>idx!==i)}))} onChange={u=>setNewProj(p=>{const houses=[...p.houses];houses[i]=u;return{...p,houses};})} />)}
        {newProj.houses.length<3&&<button onClick={()=>setNewProj(p=>({...p,houses:[...p.houses,emptyHouse()]}))} style={{ fontSize:13,color:"#E07B54",background:"none",border:"none",cursor:"pointer",padding:0,marginBottom:16,fontWeight:600 }}>+ Ajouter une maison</button>}
        <br/>
        <button onClick={addProject} style={{ marginTop:8,padding:"11px 28px",background:"#E07B54",border:"none",borderRadius:10,color:"#fff",fontWeight:700,fontSize:14,cursor:"pointer",fontFamily:"inherit" }}>Créer le projet</button>
      </div>

      <div style={{ background:"#fff",borderRadius:20,padding:28,boxShadow:"0 2px 16px rgba(0,0,0,0.07)",marginBottom:28 }}>
        <h3 style={{ fontFamily:"'Lora',serif",margin:"0 0 16px",fontSize:20 }}>Projets ({projects.length})</h3>
        {projects.map((p,i)=>{
          const color=PROJECT_COLORS[i%PROJECT_COLORS.length]; const ep=editingProject; const isEditing=ep?.id===p.id;
          if(isEditing)return(
            <div key={p.id} style={{ border:`2px solid ${color}`,borderRadius:14,marginBottom:12,overflow:"hidden" }}>
              <div style={{ background:`${color}12`,borderBottom:`1px solid ${color}30`,padding:"14px 18px",display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                <span style={{ fontWeight:700,color,fontSize:14 }}>Modifier le projet</span>
                <div style={{ display:"flex",gap:8 }}>
                  <button onClick={()=>{const updated=projects.map(proj=>proj.id===ep.id?ep:proj);setProjects(updated);onSave(allVotes,updated);setEditingProject(null);}} style={{ padding:"6px 16px",background:color,border:"none",borderRadius:8,color:"#fff",fontWeight:700,fontSize:13,cursor:"pointer",fontFamily:"inherit" }}>Enregistrer</button>
                  <button onClick={()=>setEditingProject(null)} style={{ padding:"6px 14px",background:"#f5f5f5",border:"none",borderRadius:8,color:"#888",fontSize:13,cursor:"pointer",fontFamily:"inherit" }}>Annuler</button>
                </div>
              </div>
              <div style={{ padding:"18px" }}>
                <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:16 }}>
                  <div><label style={labelStyle}>Nom</label><input value={ep.name} onChange={e=>setEditingProject(p=>({...p,name:e.target.value}))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>Proposé par</label><input value={ep.proposedBy} onChange={e=>setEditingProject(p=>({...p,proposedBy:e.target.value}))} style={inputStyle} /></div>
                </div>
                <div style={{ marginBottom:18 }}>
                  <label style={labelStyle}>Présentation PDF</label>
                  <PdfUpload pdf={ep.pdf} pdfName={ep.pdfName} color={color} onChange={({pdf,pdfName})=>setEditingProject(p=>({...p,pdf,pdfName}))} />
                </div>
                <label style={labelStyle}>Maisons</label>
                {ep.houses.map((h,hi)=><HouseFields key={h.id} house={h} index={hi} color={color} canRemove={ep.houses.length>1} onRemove={()=>setEditingProject(p=>({...p,houses:p.houses.filter((_,idx)=>idx!==hi)}))} onChange={u=>setEditingProject(p=>{const houses=[...p.houses];houses[hi]=u;return{...p,houses};})} />)}
                {ep.houses.length<3&&<button onClick={()=>setEditingProject(p=>({...p,houses:[...p.houses,{id:`h_${Date.now()}`,name:"",description:"",link:"",images:[]}]}))} style={{ fontSize:13,color,background:"none",border:"none",cursor:"pointer",padding:0,marginTop:2,fontWeight:600 }}>+ Ajouter une maison</button>}
              </div>
            </div>
          );
          return(
            <div key={p.id} style={{ display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px",borderRadius:10,marginBottom:8,background:`${color}10`,borderLeft:`4px solid ${color}` }}>
              <div>
                <div style={{ fontWeight:700,color:"#222" }}>{p.name}</div>
                <div style={{ fontSize:12,color:"#999",display:"flex",gap:8,marginTop:2 }}>
                  <span>par {p.proposedBy}</span><span>· {p.houses.length} maison{p.houses.length>1?"s":""}</span>
                  {p.pdf&&<span style={{ color,fontWeight:600 }}>· 📄 PDF</span>}
                </div>
              </div>
              <div style={{ display:"flex",gap:8 }}>
                <button onClick={()=>setEditingProject(JSON.parse(JSON.stringify({...p,pdf:p.pdf||null,pdfName:p.pdfName||""})))} style={{ background:`${color}15`,border:`1px solid ${color}40`,borderRadius:8,color,padding:"5px 12px",cursor:"pointer",fontSize:12,fontWeight:600 }}>Modifier</button>
                <button onClick={()=>{const updated=projects.filter(proj=>proj.id!==p.id);setProjects(updated);onSave(allVotes,updated);}} style={{ background:"#fff0f0",border:"1px solid #fcc",borderRadius:8,color:"#e05",padding:"5px 12px",cursor:"pointer",fontSize:12 }}>Supprimer</button>
              </div>
            </div>
          );
        })}
        {!projects.length&&<div style={{ color:"#ccc",textAlign:"center",padding:20 }}>Aucun projet</div>}
      </div>

      <div style={{ background:"#fff",borderRadius:20,padding:28,boxShadow:"0 2px 16px rgba(0,0,0,0.07)" }}>
        <h3 style={{ fontFamily:"'Lora',serif",margin:"0 0 16px",fontSize:20 }}>👥 Votants ({Object.keys(getVotingVotes(allVotes)).length})</h3>
        {Object.keys(allVotes).map(voter=>(
          <div key={voter} style={{ display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 14px",background:ADMIN_NAMES.includes(voter.toLowerCase())?"#fff8f0":"#fafafa",borderRadius:10,marginBottom:8 }}>
            <span style={{ fontWeight:600,color:"#333" }}>{voter}{ADMIN_NAMES.includes(voter.toLowerCase())&&<span style={{ fontSize:11,color:"#E07B54",marginLeft:6 }}>(admin — votes exclus)</span>}</span>
            <button onClick={()=>{const next={...allVotes};delete next[voter];setAllVotes(next);onDeleteVoter(voter);}} style={{ background:"#fff0f0",border:"1px solid #fcc",borderRadius:8,color:"#e05",padding:"4px 12px",cursor:"pointer",fontSize:12 }}>Retirer</button>
          </div>
        ))}
        <div style={{ display:"flex",gap:10,marginTop:8,flexWrap:"wrap" }}>
          <button onClick={()=>{
            const data=JSON.stringify({votes:allVotes,projects},null,2);
            const blob=new Blob([data],{type:"application/json"});
            const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="vacances_boufs_backup.json";a.click();URL.revokeObjectURL(url);
          }} style={{ padding:"10px 20px",background:"#f0f7ff",border:"1.5px solid #b3d4f5",borderRadius:10,color:"#3a7bd5",fontWeight:700,cursor:"pointer",fontFamily:"inherit" }}>
            💾 Exporter tout (JSON)
          </button>
          <button onClick={()=>{
            const votingOnly = getVotingVotes(allVotes);
            const rows = [["Votant","Projet","Lieu","Activités","Maison","Prix","Chambres","Cadre","Coup de cœur","Commentaire"]];
            projects.forEach(p => {
              Object.entries(votingOnly).forEach(([voter, uv]) => {
                const pv = uv[p.id]; if(!pv) return;
                p.houses.forEach(h => {
                  const hv = pv.houses?.[h.id]||{};
                  rows.push([voter,p.name,pv.lieu||"",pv.activites||"",h.name,hv.prix||"",hv.chambres||"",hv.cadre||"",hv.coeur?"Oui":"Non",hv.commentaire||""]);
                });
              });
            });
            const csv = rows.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(",")).join("\n");
            const blob=new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"});
            const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="votes_boufs_2026.csv";a.click();URL.revokeObjectURL(url);
          }} style={{ padding:"10px 20px",background:"#f0fff4",border:"1.5px solid #a8e6bf",borderRadius:10,color:"#2e7d52",fontWeight:700,cursor:"pointer",fontFamily:"inherit" }}>
            📊 Exporter les votes (CSV)
          </button>
          <button onClick={()=>{
            const projData = projects.map(p=>({id:p.id,name:p.name,proposedBy:p.proposedBy,pdfName:p.pdfName||"",houses:p.houses.map(h=>({id:h.id,name:h.name,description:h.description,link:h.link}))}));
            const data=JSON.stringify(projData,null,2);
            const blob=new Blob([data],{type:"application/json"});
            const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="projets_boufs_2026.json";a.click();URL.revokeObjectURL(url);
          }} style={{ padding:"10px 20px",background:"#fff8f0",border:"1.5px solid #f5cfa0",borderRadius:10,color:"#c47a20",fontWeight:700,cursor:"pointer",fontFamily:"inherit" }}>
            🏠 Exporter les projets (JSON)
          </button>
          {Object.keys(allVotes).length>0&&<button onClick={()=>{if(window.confirm("Effacer TOUS les votes ?")){{setAllVotes({});onDeleteAllVotes();}}}} style={{ padding:"10px 20px",background:"#fff0f0",border:"1.5px solid #fcc",borderRadius:10,color:"#e05",fontWeight:700,cursor:"pointer",fontFamily:"inherit" }}>🗑️ Effacer tous les votes</button>}
        </div>
      </div>
    </div>
  );
}

const labelStyle={display:"block",fontSize:12,fontWeight:600,color:"#888",marginBottom:5,textTransform:"uppercase",letterSpacing:"0.5px"};
const inputStyle={width:"100%",padding:"10px 13px",borderRadius:9,border:"1.5px solid #eee",fontSize:14,fontFamily:"inherit",boxSizing:"border-box",outline:"none",color:"#333"};

// ─── MAIN APP ────────────────────────────────────────────────────────────────
export default function App() {
  const [screen, setScreen] = useState("login");
  const [userName, setUserName] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [allVotes, setAllVotes] = useState({});
  const [projects, setProjects] = useState(DEMO_PROJECTS);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeProject, setActiveProject] = useState(0);

  // Load data from Neon via API — per-voter votes table + projects from app_data
  useEffect(() => {
    (async () => {
      try {
        // Load projects from app_data
        let projData = await dbGet(STORAGE_KEY);
        if (!projData) {
          for (const k of OLD_KEYS) {
            projData = await dbGet(k);
            if (projData) break;
          }
        }
        if (projData?.projects) setProjects(projData.projects);

        // Load all votes from per-voter votes table
        let votesFromDb = await fetchAllVotes();

        // Migration: if old data has votes but votes table is empty, migrate them
        if (Object.keys(votesFromDb).length === 0 && projData?.votes && Object.keys(projData.votes).length > 0) {
          console.log("Migrating votes from app_data to per-voter votes table...");
          for (const [voter, votes] of Object.entries(projData.votes)) {
            await saveVoterVotes(voter, votes);
          }
          votesFromDb = projData.votes;
        }

        setAllVotes(votesFromDb);
      } catch(e) {
        console.error("Failed to load data:", e);
      }
      setLoaded(true);
    })();
  }, []);

  // Save voter's votes to per-voter table + projects to app_data
  const save = useCallback(async (votes, projs, voterToSave) => {
    setSaving(true);
    const promises = [];
    // Save projects to app_data (without votes — votes are in per-voter table now)
    promises.push(dbSet(STORAGE_KEY, { projects: projs }));
    // Save the specific voter's votes if provided
    if (voterToSave && votes[voterToSave]) {
      promises.push(saveVoterVotes(voterToSave, votes[voterToSave]));
    }
    await Promise.all(promises);
    setTimeout(() => setSaving(false), 700);
  }, []);

  // Flush current voter's votes on tab close / navigation
  useEffect(() => {
    const flush = () => {
      if (!userName) return;
      const myVotes = allVotes[userName];
      if (!myVotes) return;
      // Save current voter's votes via sendBeacon
      const votePayload = JSON.stringify({ voter: userName, votes: myVotes });
      try {
        navigator.sendBeacon("/api/set-vote", new Blob([votePayload], { type: "application/json" }));
      } catch(e) {
        fetch("/api/set-vote", { method: "POST", headers: { "Content-Type": "application/json" }, body: votePayload, keepalive: true }).catch(() => {});
      }
      // Also save projects
      const projPayload = JSON.stringify({ key: STORAGE_KEY, value: { projects } });
      try {
        navigator.sendBeacon("/api/set-data", new Blob([projPayload], { type: "application/json" }));
      } catch(e) {
        fetch("/api/set-data", { method: "POST", headers: { "Content-Type": "application/json" }, body: projPayload, keepalive: true }).catch(() => {});
      }
    };
    window.addEventListener("beforeunload", flush);
    const handleVisibility = () => { if (document.visibilityState === "hidden") flush(); };
    window.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("beforeunload", flush);
      window.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [allVotes, projects, userName]);

  const handleVote = (projectId,voteObj) => {
    const next={...allVotes,[userName]:{...allVotes[userName],[projectId]:voteObj}};
    setAllVotes(next);save(next,projects,userName);
  };

  const handleLogin = async (name) => {
    setUserName(name);
    setScreen("vote");
    // Refresh this voter's votes from DB to get latest version
    const voterVotes = await fetchVoterVotes(name);
    if (voterVotes) {
      setAllVotes(prev => ({ ...prev, [name]: voterVotes }));
    }
  };

  const voterCount = Object.keys(getVotingVotes(allVotes)).length;

  if(!loaded)return(<div style={{ minHeight:"100vh",background:"#f8f6f2",display:"flex",alignItems:"center",justifyContent:"center" }}><div style={{ color:"#bbb" }}>Chargement...</div></div>);

  return (
    <div style={{ minHeight:"100vh",background:"#f8f6f2",fontFamily:"'DM Sans',sans-serif",color:"#1a1a1a" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Lora:wght@600;700;800&family=DM+Sans:wght@300;400;500;600;700&display=swap');
        *{box-sizing:border-box;}
        input:focus,textarea:focus{border-color:#E07B54!important;}
        @keyframes fadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
        ::-webkit-scrollbar{width:5px}::-webkit-scrollbar-thumb{background:#ddd;border-radius:3px}
      `}</style>

      {/* TOP NAV */}
      <nav style={{ position:"sticky",top:0,zIndex:100,background:"rgba(248,246,242,0.95)",backdropFilter:"blur(12px)",borderBottom:"1px solid #ebe8e2",padding:"0 24px",height:58,display:"flex",alignItems:"center",justifyContent:"space-between" }}>
        <div>
          <div style={{ fontFamily:"'Lora',serif",fontWeight:700,fontSize:16,letterSpacing:"-0.3px",lineHeight:1.1 }}>Vacances des boufs 2026</div>
          <div style={{ fontSize:11,color:"#aaa" }}>{voterCount} votant{voterCount!==1?"s":""} · {projects.length} projet{projects.length!==1?"s":""}
            {saving&&<span style={{ color:"#E07B54",marginLeft:6 }}>↑ enregistrement...</span>}
          </div>
        </div>
        {screen!=="login"&&(
          <div style={{ display:"flex",gap:6 }}>
            {[["vote","Voter"],["results","Résultats"],["admin","⚙️"]].map(([s,label])=>(
              <button key={s} onClick={()=>setScreen(s)} style={{ padding:"7px 16px",borderRadius:20,border:`1.5px solid ${screen===s?"#E07B54":"#ddd"}`,background:screen===s?"#E07B54":"#fff",color:screen===s?"#fff":"#777",cursor:"pointer",fontFamily:"inherit",fontWeight:600,fontSize:13,transition:"all 0.15s" }}>{label}</button>
            ))}
          </div>
        )}
      </nav>

      {/* PROJECT TABS — only on vote screen */}
      {screen==="vote"&&(
        <div style={{ background:"#f0ede8",borderBottom:"2px solid #e0dbd3",overflowX:"auto",whiteSpace:"nowrap",padding:"0 24px" }}>
          <div style={{ display:"inline-flex",gap:0,alignItems:"flex-end",minWidth:"100%" }}>
            {projects.map((p,i)=>{
              const color=PROJECT_COLORS[i%PROJECT_COLORS.length];
              const isActive=activeProject===i;
              const myVote=allVotes[userName]?.[p.id];
              const projFilled=myVote?[myVote.lieu,myVote.activites].filter(v=>v>0).length:0;
              const houseFilled=myVote?p.houses.filter(h=>{const hv=myVote.houses?.[h.id];return hv&&[hv.prix,hv.chambres,hv.cadre].some(v=>v>0);}).length:0;
              const isDone=projFilled===2&&houseFilled===p.houses.length;
              return(
                <button key={p.id} onClick={()=>setActiveProject(i)} style={{
                  display:"inline-flex",flexDirection:"column",alignItems:"flex-start",
                  padding:"10px 18px 8px",
                  border:"none",borderTop:`3px solid ${isActive?color:"transparent"}`,
                  borderLeft:isActive?"1px solid #e0dbd3":"1px solid transparent",
                  borderRight:isActive?"1px solid #e0dbd3":"1px solid transparent",
                  borderBottom:"none",
                  background:isActive?"#f8f6f2":"transparent",
                  cursor:"pointer",fontFamily:"inherit",
                  marginBottom:isActive?"-2px":0,
                  zIndex:isActive?2:1,
                  position:"relative",
                  minWidth:120, maxWidth:180,
                  transition:"all 0.15s",
                }}>
                  <div style={{ fontSize:11,color:isActive?color:"#aaa",fontWeight:700,marginBottom:2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",width:"100%" }}>
                    {isDone?"✅ ":projFilled>0||houseFilled>0?"✏️ ":""}{p.proposedBy}
                  </div>
                  <div style={{ fontSize:12,fontWeight:isActive?700:500,color:isActive?"#1a1a1a":"#888",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",width:"100%" }}>
                    {p.name.replace("Les Boufs ","").replace("Vacances ","Vac. ")}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div style={{ maxWidth:860,margin:"0 auto",padding:"32px 20px",animation:"fadeUp 0.4s ease" }}>

        {screen==="login"&&(
          <div style={{ maxWidth:440,margin:"60px auto",textAlign:"center" }}>
            <h1 style={{ fontFamily:"'Lora',serif",fontSize:36,margin:"0 0 8px",lineHeight:1.2 }}>Vacances des boufs 2026</h1>
            <p style={{ color:"#888",marginBottom:36,fontSize:15,fontStyle:"italic" }}>Plateforme de vote</p>
            <input value={nameInput} onChange={e=>setNameInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&nameInput.trim()&&handleLogin(nameInput.trim())} placeholder="Ton prénom..." style={{ ...inputStyle,fontSize:16,padding:"14px 18px",marginBottom:12,borderColor:"#ddd",borderRadius:12 }} />
            <button onClick={()=>{if(nameInput.trim()){handleLogin(nameInput.trim());}}} style={{ width:"100%",padding:14,background:"#E07B54",border:"none",borderRadius:12,color:"#fff",fontSize:16,fontWeight:700,cursor:"pointer",fontFamily:"inherit" }}>Commencer à voter →</button>
            {voterCount>0&&<p style={{ marginTop:20,color:"#bbb",fontSize:13 }}>{Object.keys(getVotingVotes(allVotes)).slice(0,5).join(", ")} {voterCount===1?"a":"ont"} déjà voté.</p>}
          </div>
        )}

        {screen==="vote"&&(
          <div>
            <div style={{ marginBottom:22 }}>
              <h2 style={{ fontFamily:"'Lora',serif",fontSize:24,margin:0 }}>Bonjour <span style={{ color:"#E07B54" }}>{userName}</span> 👋</h2>
              <p style={{ color:"#999",margin:"5px 0 0",fontSize:13 }}>Note chaque projet via les onglets — tes votes sont sauvegardés automatiquement.</p>
            </div>
            {projects[activeProject]&&(
              <ProjectVoteCard
                key={projects[activeProject].id}
                project={projects[activeProject]}
                userVote={allVotes[userName]?.[projects[activeProject].id]}
                onChange={v=>handleVote(projects[activeProject].id,v)}
                color={PROJECT_COLORS[activeProject%PROJECT_COLORS.length]}
              />
            )}
            <div style={{ display:"flex",justifyContent:"space-between",marginTop:20 }}>
              <button onClick={()=>setActiveProject(p=>Math.max(0,p-1))} disabled={activeProject===0}
                style={{ padding:"10px 24px",borderRadius:20,border:"1.5px solid #ddd",background:activeProject===0?"#f5f5f5":"#fff",color:activeProject===0?"#ccc":"#555",cursor:activeProject===0?"default":"pointer",fontFamily:"inherit",fontWeight:600,fontSize:13 }}>← Précédent</button>
              <span style={{ fontSize:12,color:"#aaa",alignSelf:"center" }}>{activeProject+1} / {projects.length}</span>
              <button onClick={()=>setActiveProject(p=>Math.min(projects.length-1,p+1))} disabled={activeProject===projects.length-1}
                style={{ padding:"10px 24px",borderRadius:20,border:"1.5px solid #ddd",background:activeProject===projects.length-1?"#f5f5f5":"#fff",color:activeProject===projects.length-1?"#ccc":"#555",cursor:activeProject===projects.length-1?"default":"pointer",fontFamily:"inherit",fontWeight:600,fontSize:13 }}>Suivant →</button>
            </div>
          </div>
        )}

        {screen==="results"&&(
          <div>
            <div style={{ marginBottom:24 }}>
              <h2 style={{ fontFamily:"'Lora',serif",fontSize:26,margin:0 }}>Résultats</h2>
              <p style={{ color:"#999",margin:"6px 0 0",fontSize:14 }}>{voterCount} votant{voterCount!==1?"s":""} · score = meilleure maison ×70% + destination ×30%</p>
            </div>
            <ResultsView allVotes={allVotes} projects={projects} userName={userName} />
          </div>
        )}

        {screen==="admin"&&<AdminView projects={projects} setProjects={setProjects} allVotes={allVotes} setAllVotes={setAllVotes}
          onSave={(votes, projs) => save(votes, projs)}
          onDeleteVoter={async (voter) => { await deleteVoterVotes(voter); await dbSet(STORAGE_KEY, { projects }); }}
          onDeleteAllVotes={async () => { for (const voter of Object.keys(allVotes)) { await deleteVoterVotes(voter); } }}
        />}
      </div>
    </div>
  );
}
