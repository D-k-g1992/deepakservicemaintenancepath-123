import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Activity, AlertTriangle, BarChart3, Bell, Boxes, ClipboardList, Cloud,
  Gauge, HardHat, LayoutDashboard, LogOut, Menu, Plus, RefreshCw, Search,
  Settings, ShieldCheck, Truck, Wrench, X
} from 'lucide-react'
import { supabase, isConfigured } from './lib/supabase'

type Equipment = {
  id: string; asset_code: string; name: string; category: string; make: string | null;
  model: string | null; camp_id: string | null; meter_type: 'Hours'|'KM';
  current_meter: number; status: string; notes?: string | null
}
type Camp = { id: string; name: string; location: string | null }
type Schedule = { id: string; equipment_id: string; system_name: string; service_task: string; meter_type: string; next_due_meter: number; priority: string; equipment?: Equipment }
type RecordRow = { id: string; equipment_id: string; service_date: string; system_name: string; work_description: string; cost: number; meter_reading: number; meter_type: string; equipment?: Equipment }

const demoEquipment: Equipment[] = [
  {id:'demo1',asset_code:'WL-1373',name:'Wheel Loader 1373',category:'Wheel Loader',make:'Caterpillar',model:'966',camp_id:null,meter_type:'Hours',current_meter:4250,status:'Running'},
  {id:'demo2',asset_code:'GR-1945',name:'Soil Compactor 1945',category:'Compactor',make:'JCB',model:'VM',camp_id:null,meter_type:'Hours',current_meter:1945,status:'Under Maintenance'},
  {id:'demo3',asset_code:'MG-025',name:'Motor Grader 025',category:'Motor Grader',make:'CAT',model:'120K',camp_id:null,meter_type:'Hours',current_meter:5820,status:'Available'},
  {id:'demo4',asset_code:'EX-011',name:'Excavator 011',category:'Excavator',make:'Komatsu',model:'PC210',camp_id:null,meter_type:'Hours',current_meter:3210,status:'Breakdown'}
]

const systems = ['Engine','Gearbox','Transmission','Hydraulic','Differential','Cooling System','Electrical','Lubrication','Undercarriage','Tyre','Battery','General']
const nav = [
  {id:'dashboard',label:'Overview',icon:LayoutDashboard},
  {id:'equipment',label:'Equipment Register',icon:Truck},
  {id:'schedules',label:'Service Schedules',icon:ClipboardList},
  {id:'history',label:'Maintenance History',icon:Wrench},
  {id:'camps',label:'Camp Management',icon:HardHat}
]

export default function App() {
  const [session,setSession] = useState<any>(null)
  const [email,setEmail] = useState('')
  const [password,setPassword] = useState('')
  const [authError,setAuthError] = useState('')
  const [page,setPage] = useState('dashboard')
  const [mobileNav,setMobileNav] = useState(false)
  const [equipment,setEquipment] = useState<Equipment[]>([])
  const [camps,setCamps] = useState<Camp[]>([])
  const [schedules,setSchedules] = useState<Schedule[]>([])
  const [records,setRecords] = useState<RecordRow[]>([])
  const [loading,setLoading] = useState(false)
  const [query,setQuery] = useState('')
  const [modal,setModal] = useState<'equipment'|'schedule'|'record'|'camp'|null>(null)
  const [notice,setNotice] = useState('')
  const [campName,setCampName] = useState('')
  const [campLocation,setCampLocation] = useState('')
  const [eq,setEq] = useState({asset_code:'',name:'',category:'Excavator',make:'',model:'',camp_id:'',meter_type:'Hours' as 'Hours'|'KM',current_meter:'0',status:'Available'})
  const [sch,setSch] = useState({equipment_id:'',system_name:'Engine',service_task:'Oil & filter service',meter_type:'Hours',next_due_meter:'',priority:'Normal'})
  const [rec,setRec] = useState({equipment_id:'',service_date:new Date().toISOString().slice(0,10),meter_reading:'',meter_type:'Hours',system_name:'Engine',work_description:'',parts_replaced:'',oil_grade_quantity:'',agency_technician:'',cost:'0',downtime_hours:'0'})

  async function loadData() {
    if (!supabase || !session) return
    setLoading(true)
    const [e,c,s,r] = await Promise.all([
      supabase.from('equipment').select('*').order('created_at',{ascending:false}),
      supabase.from('camps').select('*').order('name'),
      supabase.from('service_schedules').select('*').order('created_at',{ascending:false}),
      supabase.from('maintenance_records').select('*').order('service_date',{ascending:false}).limit(100)
    ])
    if (e.error || c.error || s.error || r.error) setNotice([e.error,c.error,s.error,r.error].find(Boolean)?.message || 'Could not load data')
    setEquipment(e.data || []); setCamps(c.data || []); setSchedules(s.data || []); setRecords(r.data || [])
    setLoading(false)
  }

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({data}) => setSession(data.session))
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,next) => setSession(next))
    return () => subscription.unsubscribe()
  },[])
  useEffect(() => { if (session) loadData() },[session])
  const demo = !isConfigured
  const shownEquipment = demo ? demoEquipment : equipment
  const filtered = useMemo(()=>shownEquipment.filter(x => `${x.asset_code} ${x.name} ${x.category} ${x.status}`.toLowerCase().includes(query.toLowerCase())),[shownEquipment,query])
  const breakdowns = shownEquipment.filter(x=>x.status==='Breakdown').length
  const running = shownEquipment.filter(x=>x.status==='Running').length
  const due = schedules.filter(s=>{const machine=shownEquipment.find(e=>e.id===s.equipment_id);return machine && Number(s.next_due_meter)<=Number(machine.current_meter)}).length

  async function signIn(e:FormEvent) {
    e.preventDefault(); setAuthError('')
    if (!supabase) return
    const {error} = await supabase.auth.signInWithPassword({email,password})
    if(error) setAuthError(error.message)
  }
  async function signOut(){await supabase?.auth.signOut();setSession(null)}
  async function addEquipment(e:FormEvent){
    e.preventDefault(); if(!supabase) return
    const {error}=await supabase.from('equipment').insert({...eq,current_meter:Number(eq.current_meter),camp_id:eq.camp_id||null})
    if(error){setNotice(error.message);return}
    setModal(null);setEq({asset_code:'',name:'',category:'Excavator',make:'',model:'',camp_id:'',meter_type:'Hours',current_meter:'0',status:'Available'});loadData();setNotice('Equipment saved successfully')
  }
  async function addSchedule(e:FormEvent){
    e.preventDefault();if(!supabase)return
    const machine=equipment.find(x=>x.id===sch.equipment_id);if(!machine)return
    const {error}=await supabase.from('service_schedules').insert({...sch,meter_type:machine.meter_type,next_due_meter:Number(sch.next_due_meter),last_service_meter:Number(machine.current_meter)})
    if(error){setNotice(error.message);return} setModal(null);loadData();setNotice('Service schedule saved')
  }
  async function addRecord(e:FormEvent){
    e.preventDefault();if(!supabase)return
    const machine=equipment.find(x=>x.id===rec.equipment_id);if(!machine)return
    const {error}=await supabase.from('maintenance_records').insert({...rec,meter_reading:Number(rec.meter_reading),cost:Number(rec.cost),downtime_hours:Number(rec.downtime_hours),meter_type:machine.meter_type})
    if(error){setNotice(error.message);return} setModal(null);loadData();setNotice('Maintenance record saved')
  }
  async function addCamp(e:FormEvent){
    e.preventDefault();if(!supabase)return
    const {error}=await supabase.from('camps').insert({name:campName,location:campLocation})
    if(error){setNotice(error.message);return}setCampName('');setCampLocation('');setModal(null);loadData();setNotice('Camp added')
  }

  if (!session && !demo) return <div className="login-wrap"><div className="login-card"><div className="brand-mark"><Settings size={26}/></div><div className="eyebrow">CONSTRUCTION EQUIPMENT INTELLIGENCE</div><h1>SMART MECH <span>AI</span></h1><p className="muted">Secure Mechanical Manager Login</p><form onSubmit={signIn}><label>Email address</label><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="manager@company.com"/><label>Password</label><input type="password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter password"/>{authError&&<p className="error">{authError}</p>}<button className="primary full">Sign in securely</button></form><div className="login-foot"><ShieldCheck size={15}/> Protected by Supabase Authentication</div></div></div>

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav?'open':''}`}>
      <div className="brand"><div className="brand-mark"><Settings size={23}/></div><div><strong>SMART MECH <span>AI</span></strong><small>Machinery Intelligence</small></div><button className="icon-btn close-nav" onClick={()=>setMobileNav(false)}><X/></button></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav>{nav.map(item=><button key={item.id} className={`nav-item ${page===item.id?'active':''}`} onClick={()=>{setPage(item.id);setMobileNav(false)}}><item.icon size={18}/>{item.label}</button>)}</nav>
      <div className="sidebar-bottom"><div className="secure-note"><ShieldCheck size={17}/><div><b>Secure workspace</b><small>Manager access</small></div></div><div className="user-row"><div className="avatar">DG</div><div className="user-meta"><b>{session?.user?.email || 'Mechanical Manager'}</b><small>Project Owner</small></div><button className="icon-btn" title="Sign out" onClick={signOut}><LogOut size={17}/></button></div></div>
    </aside>
    {mobileNav&&<div className="scrim" onClick={()=>setMobileNav(false)}/>}
    <main className="main-area">
      <header className="topbar"><button className="icon-btn menu-btn" onClick={()=>setMobileNav(true)}><Menu/></button><div className="breadcrumb">Workspace <span>/</span> {nav.find(n=>n.id===page)?.label || 'Overview'}</div><div className="top-actions"><span className="connection"><span className={`dot ${demo?'amber':'green'}`}/>{demo?'Preview mode':'Cloud connected'}</span><button className="icon-btn" onClick={loadData} title="Refresh"><RefreshCw size={18}/></button><button className="icon-btn" title="Notifications"><Bell size={18}/></button></div></header>
      <div className="content">
        {notice&&<div className="notice"><span>{notice}</span><button onClick={()=>setNotice('')}><X size={15}/></button></div>}
        {demo&&<div className="setup-banner"><Cloud size={19}/><div><b>Preview environment</b><span>Connect Supabase to enable secure login and permanent cloud records. Demo values are sample data only.</span></div></div>}
        {page==='dashboard'&&<><div className="page-heading"><div><div className="eyebrow">FLEET COMMAND CENTER</div><h1>Good morning, Mechanical Manager</h1><p>Machinery health, maintenance activity and fleet visibility at a glance.</p></div><button className="primary" onClick={()=>setModal('equipment')}><Plus size={17}/> Add equipment</button></div>
          <div className="metric-grid"><Metric icon={<Truck/>} label="Total equipment" value={shownEquipment.length} hint="Registered assets"/><Metric icon={<Activity/>} label="Running" value={running} hint="Currently operational" tone="green"/><Metric icon={<AlertTriangle/>} label="Breakdowns" value={breakdowns} hint="Requires attention" tone="red"/><Metric icon={<ClipboardList/>} label="Service due" value={due} hint="Based on meter reading" tone="amber"/></div>
          <div className="dashboard-grid"><section className="panel fleet-panel"><div className="panel-head"><div><h2>Equipment overview</h2><p>Latest fleet status</p></div><button className="text-btn" onClick={()=>setPage('equipment')}>View register →</button></div><EquipmentTable rows={shownEquipment.slice(0,5)} camps={camps}/></section><section className="panel"><div className="panel-head"><div><h2>Maintenance priorities</h2><p>Items needing action</p></div><AlertTriangle size={19} className="amber-text"/></div>{breakdowns?shownEquipment.filter(x=>x.status==='Breakdown').map(x=><div className="priority" key={x.id}><div className="priority-icon red-bg"><Wrench size={17}/></div><div><b>{x.name}</b><small>{x.asset_code} · Breakdown status</small></div><span className="pill red">Critical</span></div>):<Empty text="No breakdowns currently recorded."/>}{due>0&&<div className="priority"><div className="priority-icon amber-bg"><Gauge size={17}/></div><div><b>{due} service schedule(s)</b><small>Meter reading has reached due value</small></div></div>}</section></div>
          <section className="panel quick-panel"><div className="panel-head"><div><h2>Quick actions</h2><p>Create a new maintenance entry</p></div></div><div className="quick-actions"><Quick label="Add equipment" icon={<Truck/>} onClick={()=>setModal('equipment')}/><Quick label="New service schedule" icon={<ClipboardList/>} onClick={()=>setModal('schedule')}/><Quick label="Record maintenance" icon={<Wrench/>} onClick={()=>setModal('record')}/><Quick label="Add camp" icon={<HardHat/>} onClick={()=>setModal('camp')}/></div></section>
        </>}
        {page==='equipment'&&<><div className="page-heading"><div><div className="eyebrow">ASSET MANAGEMENT</div><h1>Equipment Register</h1><p>Central register for all construction machinery and vehicles.</p></div><button className="primary" onClick={()=>setModal('equipment')}><Plus size={17}/> Add equipment</button></div><section className="panel"><div className="table-toolbar"><div className="searchbox"><Search size={17}/><input placeholder="Search asset, category or status..." value={query} onChange={e=>setQuery(e.target.value)}/></div><span className="muted small">{filtered.length} assets</span></div><EquipmentTable rows={filtered} camps={camps}/></section></>}
        {page==='schedules'&&<><div className="page-heading"><div><div className="eyebrow">PREVENTIVE MAINTENANCE</div><h1>Service Schedules</h1><p>Plan preventive maintenance by running hours or kilometres.</p></div><button className="primary" onClick={()=>setModal('schedule')} disabled={demo}><Plus size={17}/> New schedule</button></div><section className="panel"><DataTable headers={['Equipment','System','Service task','Meter type','Next due','Priority']} rows={schedules.map(s=>[equipment.find(e=>e.id===s.equipment_id)?.name||'—',s.system_name,s.service_task,s.meter_type,Number(s.next_due_meter).toLocaleString(),s.priority])}/>{schedules.length===0&&<Empty text="No service schedules yet. Add your first preventive maintenance schedule."/ >}</section></>}
        {page==='history'&&<><div className="page-heading"><div><div className="eyebrow">WORKSHOP & FIELD RECORDS</div><h1>Maintenance History</h1><p>Track completed repairs, replaced parts, costs and downtime.</p></div><button className="primary" onClick={()=>setModal('record')} disabled={demo}><Plus size={17}/> Record work</button></div><section className="panel"><DataTable headers={['Date','Equipment','System','Work performed','Meter','Cost']} rows={records.map(r=>[r.service_date,equipment.find(e=>e.id===r.equipment_id)?.name||'—',r.system_name,r.work_description,`${r.meter_reading} ${r.meter_type}`,`₹${Number(r.cost).toLocaleString()}`])}/>{records.length===0&&<Empty text="No maintenance records yet."/ >}</section></>}
        {page==='camps'&&<><div className="page-heading"><div><div className="eyebrow">PROJECT LOCATIONS</div><h1>Camp Management</h1><p>Organise equipment by project camp and location.</p></div><button className="primary" onClick={()=>setModal('camp')}><Plus size={17}/> Add camp</button></div><div className="camp-grid">{camps.map(c=><div className="panel camp-card" key={c.id}><div className="camp-icon"><HardHat/></div><h3>{c.name}</h3><p>{c.location||'Location not added'}</p><span className="muted small">{equipment.filter(e=>e.camp_id===c.id).length} registered assets</span></div>)}</div>{camps.length===0&&<section className="panel"><Empty text="No camps added yet."/></section>}</>}
      </div>
      <footer className="footer"><span>© 2026 SMART MECH AI</span><span>Built for construction equipment reliability</span></footer>
    </main>
    {modal&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(null)}}><div className="modal"><div className="modal-head"><div><div className="eyebrow">SMART MECH AI</div><h2>{modal==='equipment'?'Register equipment':modal==='schedule'?'Create service schedule':modal==='record'?'Record maintenance work':'Add project camp'}</h2></div><button className="icon-btn" onClick={()=>setModal(null)}><X/></button></div>
      {modal==='equipment'&&<form onSubmit={addEquipment} className="form-grid"><Field label="Asset code *"><input required value={eq.asset_code} onChange={e=>setEq({...eq,asset_code:e.target.value})} placeholder="e.g. EX-001"/></Field><Field label="Equipment name *"><input required value={eq.name} onChange={e=>setEq({...eq,name:e.target.value})} placeholder="e.g. Excavator 01"/></Field><Field label="Category"><select value={eq.category} onChange={e=>setEq({...eq,category:e.target.value})}>{['Excavator','JCB','Wheel Loader','Motor Grader','Dozer','Compactor','Road Roller','Paver','Tipper / Dumper','HMP','WMM Plant','RMC Plant','Crusher','Water Tanker','Other'].map(x=><option>{x}</option>)}</select></Field><Field label="Camp"><select value={eq.camp_id} onChange={e=>setEq({...eq,camp_id:e.target.value})}><option value="">Select camp</option>{camps.map(c=><option value={c.id}>{c.name}</option>)}</select></Field><Field label="Make"><input value={eq.make} onChange={e=>setEq({...eq,make:e.target.value})} placeholder="Manufacturer"/></Field><Field label="Model"><input value={eq.model} onChange={e=>setEq({...eq,model:e.target.value})}/></Field><Field label="Meter type"><select value={eq.meter_type} onChange={e=>setEq({...eq,meter_type:e.target.value as 'Hours'|'KM'})}><option>Hours</option><option>KM</option></select></Field><Field label="Current reading"><input type="number" min="0" step="0.1" value={eq.current_meter} onChange={e=>setEq({...eq,current_meter:e.target.value})}/></Field><Field label="Current status"><select value={eq.status} onChange={e=>setEq({...eq,status:e.target.value})}>{['Available','Running','Breakdown','Under Maintenance','Standby'].map(x=><option>{x}</option>)}</select></Field><div className="form-actions"><button type="button" className="secondary" onClick={()=>setModal(null)}>Cancel</button><button className="primary">Save equipment</button></div></form>}
      {modal==='schedule'&&<form onSubmit={addSchedule} className="form-grid"><Field label="Equipment *"><select required value={sch.equipment_id} onChange={e=>setSch({...sch,equipment_id:e.target.value})}><option value="">Select equipment</option>{equipment.map(x=><option value={x.id}>{x.asset_code} – {x.name}</option>)}</select></Field><Field label="System"><select value={sch.system_name} onChange={e=>setSch({...sch,system_name:e.target.value})}>{systems.map(x=><option>{x}</option>)}</select></Field><Field label="Service task *" wide><input required value={sch.service_task} onChange={e=>setSch({...sch,service_task:e.target.value})}/></Field><Field label="Next due meter reading *"><input required type="number" min="0" value={sch.next_due_meter} onChange={e=>setSch({...sch,next_due_meter:e.target.value})}/></Field><Field label="Priority"><select value={sch.priority} onChange={e=>setSch({...sch,priority:e.target.value})}>{['Low','Normal','High','Critical'].map(x=><option>{x}</option>)}</select></Field><div className="form-actions"><button type="button" className="secondary" onClick={()=>setModal(null)}>Cancel</button><button className="primary">Save schedule</button></div></form>}
      {modal==='record'&&<form onSubmit={addRecord} className="form-grid"><Field label="Equipment *"><select required value={rec.equipment_id} onChange={e=>{const x=equipment.find(y=>y.id===e.target.value);setRec({...rec,equipment_id:e.target.value,meter_type:x?.meter_type||'Hours'})}}><option value="">Select equipment</option>{equipment.map(x=><option value={x.id}>{x.asset_code} – {x.name}</option>)}</select></Field><Field label="Service date"><input type="date" value={rec.service_date} onChange={e=>setRec({...rec,service_date:e.target.value})}/></Field><Field label="System"><select value={rec.system_name} onChange={e=>setRec({...rec,system_name:e.target.value})}>{systems.map(x=><option>{x}</option>)}</select></Field><Field label="Meter reading"><input type="number" min="0" value={rec.meter_reading} onChange={e=>setRec({...rec,meter_reading:e.target.value})}/></Field><Field label="Work performed *" wide><textarea required value={rec.work_description} onChange={e=>setRec({...rec,work_description:e.target.value})}/></Field><Field label="Parts replaced"><input value={rec.parts_replaced} onChange={e=>setRec({...rec,parts_replaced:e.target.value})}/></Field><Field label="Oil grade / quantity"><input value={rec.oil_grade_quantity} onChange={e=>setRec({...rec,oil_grade_quantity:e.target.value})}/></Field><Field label="Agency / Technician"><input value={rec.agency_technician} onChange={e=>setRec({...rec,agency_technician:e.target.value})}/></Field><Field label="Cost (₹)"><input type="number" min="0" value={rec.cost} onChange={e=>setRec({...rec,cost:e.target.value})}/></Field><Field label="Downtime (hours)"><input type="number" min="0" step="0.1" value={rec.downtime_hours} onChange={e=>setRec({...rec,downtime_hours:e.target.value})}/></Field><div className="form-actions"><button type="button" className="secondary" onClick={()=>setModal(null)}>Cancel</button><button className="primary">Save maintenance record</button></div></form>}
      {modal==='camp'&&<form onSubmit={addCamp} className="form-grid"><Field label="Camp name *" wide><input required value={campName} onChange={e=>setCampName(e.target.value)} placeholder="e.g. 25+000 CH Camp"/></Field><Field label="Location" wide><input value={campLocation} onChange={e=>setCampLocation(e.target.value)} placeholder="Project / district / state"/></Field><div className="form-actions"><button type="button" className="secondary" onClick={()=>setModal(null)}>Cancel</button><button className="primary">Save camp</button></div></form>}
    </div></div>}
  </div>
}

function Metric({icon,label,value,hint,tone='blue'}:{icon:React.ReactNode,label:string,value:number,hint:string,tone?:string}){return <div className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-hint">{hint}</div></div>}
function EquipmentTable({rows,camps}:{rows:Equipment[],camps:Camp[]}){return <div className="table-wrap"><table><thead><tr><th>Equipment</th><th>Category</th><th>Camp</th><th>Meter</th><th>Status</th></tr></thead><tbody>{rows.map(x=><tr key={x.id}><td><div className="asset-cell"><div className="asset-icon"><Truck size={17}/></div><div><b>{x.name}</b><small>{x.asset_code} · {[x.make,x.model].filter(Boolean).join(' ')}</small></div></div></td><td>{x.category}</td><td>{camps.find(c=>c.id===x.camp_id)?.name||'—'}</td><td>{Number(x.current_meter).toLocaleString()} {x.meter_type}</td><td><span className={`pill ${x.status==='Running'?'green':x.status==='Breakdown'?'red':x.status==='Under Maintenance'?'amber':'neutral'}`}>{x.status}</span></td></tr>)}</tbody></table>{rows.length===0&&<Empty text="No equipment registered yet."/>}</div>}
function DataTable({headers,rows}:{headers:string[],rows:(string|number)[][]}){return <div className="table-wrap"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div>}
function Field({label,children,wide=false}:{label:string,children:React.ReactNode,wide?:boolean}){return <label className={`field ${wide?'wide':''}`}><span>{label}</span>{children}</label>}
function Empty({text}:{text:string}){return <div className="empty"><Boxes size={26}/><span>{text}</span></div>}
function Quick({label,icon,onClick}:{label:string,icon:React.ReactNode,onClick:()=>void}){return <button className="quick-action" onClick={onClick}><span>{icon}</span><b>{label}</b></button>}
