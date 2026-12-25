import { useRef, useState } from 'react';
import { Room, RoomEvent } from 'livekit-client';

const API = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');
type Tab = 'overview' | 'members' | 'meetings' | 'polls' | 'live';
const nav: { id: Tab; label: string; icon: string }[] = [
  { id: 'overview', label: 'Overview', icon: '◫' },
  { id: 'members', label: 'Members', icon: '♙' },
  { id: 'meetings', label: 'Meetings', icon: '▣' },
  { id: 'polls', label: 'Polls & Q&A', icon: '☷' },
  { id: 'live', label: 'Live meeting', icon: '◉' },
];

async function api(path: string, init?: RequestInit) {
  const response = await fetch(API + path, init);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message || body.error || 'Request failed');
  return body;
}

export default function App() {
  const [tab, setTab] = useState<Tab>('overview');
  const [adminKey, setAdminKey] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [importResult, setImportResult] = useState('');
  const [title, setTitle] = useState('Society General Meeting');
  const [meetingId, setMeetingId] = useState('');
  const [mygateId, setMygateId] = useState('');
  const [flat, setFlat] = useState('');
  const [status, setStatus] = useState('');
  const [joined, setJoined] = useState(false);
  const [question, setQuestion] = useState('');
  const [questions, setQuestions] = useState<Array<{id:number;question:string;flat_number:string;member_name:string;answered:boolean}>>([]);
  const [pollQuestion, setPollQuestion] = useState('');
  const [options, setOptions] = useState('Yes\nNo');
  const [pollId, setPollId] = useState('');
  const [createdOptions, setCreatedOptions] = useState<Array<{id:number;text:string}>>([]);
  const [optionId, setOptionId] = useState('');
  const [pollResults, setPollResults] = useState<Array<{id:number;option_text:string;votes:number}>>([]);
  const [mediaStatus, setMediaStatus] = useState('Camera and microphone are off.');
  const [liveRoom, setLiveRoom] = useState<Room | null>(null);
  const roomContainer = useRef<HTMLDivElement>(null);

  async function upload() {
    if (!file) { setImportResult('Choose an Excel file first.'); return; }
    const fd = new FormData(); fd.append('file', file);
    try {
      const result = await api('/api/admin/members/import', { method:'POST', headers:{'X-Admin-Key':adminKey}, body:fd });
      setImportResult(JSON.stringify(result, null, 2));
    } catch (error) { setImportResult(String(error)); }
  }
  async function createMeeting() {
    try {
      const result = await api('/api/meetings', {method:'POST',headers:{'Content-Type':'application/json','X-Admin-Key':adminKey},body:JSON.stringify({title})});
      setMeetingId(String(result.id)); setJoined(false); setStatus('Meeting created. ID: '+result.id);
    } catch(error) { setStatus(String(error)); }
  }
  async function join() {
    try {
      const result = await api('/api/meetings/'+meetingId+'/join', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mygateId,flatNumber:flat})});
      setJoined(true); setStatus('Joined: '+result.memberName+' ('+result.flatNumber+') · '+result.role);
    } catch(error) { setJoined(false); setStatus(String(error)); }
  }
  async function submitQuestion() {
    try {
      await api('/api/meetings/'+meetingId+'/questions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mygateId,flatNumber:flat,question})});
      setQuestion(''); setStatus('Question submitted to the host.');
    } catch(error) { setStatus(String(error)); }
  }
  async function loadQuestions() {
    try { setQuestions(await api('/api/meetings/'+meetingId+'/questions')); }
    catch(error) { setStatus(String(error)); }
  }
  async function markAnswered(questionId: number) {
    try {
      await api('/api/admin/meetings/'+meetingId+'/questions/'+questionId+'/answer',{method:'PATCH',headers:{'X-Admin-Key':adminKey}});
      await loadQuestions(); setStatus('Question marked as answered.');
    } catch(error) { setStatus(String(error)); }
  }
  async function closePoll() {
    try {
      await api('/api/admin/meetings/'+meetingId+'/polls/'+pollId+'/close',{method:'PATCH',headers:{'X-Admin-Key':adminKey}});
      setStatus('Poll closed. No further votes will be accepted.');
    } catch(error) { setStatus(String(error)); }
  }
  async function createPoll() {
    try {
      const result = await api('/api/meetings/'+meetingId+'/polls',{method:'POST',headers:{'Content-Type':'application/json','X-Admin-Key':adminKey},body:JSON.stringify({question:pollQuestion,options:options.split('\n').map(x=>x.trim()).filter(Boolean)})});
      setPollId(String(result.id)); setCreatedOptions(result.options || []); setStatus('Poll created. Poll ID: '+result.id);
    } catch(error) { setStatus(String(error)); }
  }
  async function vote() {
    try {
      await api('/api/meetings/'+meetingId+'/polls/'+pollId+'/vote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mygateId,flatNumber:flat,optionId:Number(optionId)})});
      setStatus('Your vote has been recorded.');
    } catch(error) { setStatus(String(error)); }
  }
  async function loadResults() {
    try { setPollResults(await api('/api/meetings/'+meetingId+'/polls/'+pollId+'/results')); }
    catch(error) { setStatus(String(error)); }
  }
  async function connectLiveMeeting() {
    if (!joined || !meetingId) { setMediaStatus('Verify and join this meeting first.'); return; }
    try {
      const credentials = await api('/api/meetings/'+meetingId+'/livekit-token', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mygateId,flatNumber:flat})});
      const room = new Room({ adaptiveStream:true, dynacast:true });
      room.on(RoomEvent.TrackSubscribed, track => {
        const element = track.attach(); element.style.width = 'min(100%, 420px)'; element.style.maxHeight = '280px'; element.style.objectFit = 'cover'; element.style.borderRadius = '14px'; roomContainer.current?.appendChild(element);
      });
      room.on(RoomEvent.TrackUnsubscribed, track => track.detach().forEach(element => element.remove()));
      room.on(RoomEvent.LocalTrackPublished, publication => {
        if (publication.track) { const element = publication.track.attach(); element.style.width = 'min(100%, 420px)'; element.style.maxHeight = '280px'; element.style.objectFit = 'cover'; element.style.borderRadius = '14px'; roomContainer.current?.appendChild(element); }
      });
      await room.connect(credentials.serverUrl, credentials.token);
      await room.localParticipant.setCameraEnabled(true); await room.localParticipant.setMicrophoneEnabled(true);
      setLiveRoom(room); setMediaStatus('Connected to live meeting room: '+credentials.roomName+' ('+credentials.role+').');
    } catch(error) { setMediaStatus('Could not connect to LiveKit: '+String(error)); }
  }
  async function disconnectLiveMeeting() {
    if (liveRoom) await liveRoom.disconnect();
    setLiveRoom(null); if (roomContainer.current) roomContainer.current.replaceChildren();
    setMediaStatus('Disconnected from the live meeting.');
  }

  const pageTitle = nav.find(item => item.id === tab)?.label ?? 'Overview';
  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand-lockup" href="#" onClick={e => {e.preventDefault();setTab('overview');}}>
        <span className="brand-mark">S</span><span><strong>SocietyMeet</strong><small>COMMUNITY PORTAL</small></span>
      </a>
      <div className="side-caption">WORKSPACE</div>
      <nav className="side-nav" aria-label="Main navigation">
        {nav.map(item => <button key={item.id} className={tab===item.id?'nav-item active':'nav-item'} onClick={()=>setTab(item.id)}><span className="nav-icon">{item.icon}</span>{item.label}{tab===item.id&&<span className="nav-indicator"/>}</button>)}
      </nav>
      <div className="sidebar-bottom"><div className="society-avatar">R1</div><div><strong>My Society</strong><small>Management workspace</small></div><span className="online-dot"/></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div><div className="breadcrumb">Workspace <span>/</span> {pageTitle}</div><h1>{pageTitle}</h1></div><div className="topbar-right"><span className="preview-pill"><i/> Preview environment</span><div className="profile-chip">A<span>Admin</span></div></div></header>
      <nav className="mobile-nav" aria-label="Main navigation">{nav.map(item=><button key={item.id} className={tab===item.id?'mobile-tab active':'mobile-tab'} onClick={()=>setTab(item.id)}>{item.icon} {item.label}</button>)}</nav>
      <div className="content">
        {status && <div className="notice" role="status"><span>ⓘ</span><div>{status}</div><button aria-label="Dismiss message" onClick={()=>setStatus('')}>×</button></div>}
        {tab==='overview' && <>
          <section className="welcome-card"><div><span className="kicker">SOCIETY MANAGEMENT</span><h2>Good to see you.</h2><p>Your community meetings, members and decisions—all in one place.</p><button className="button button-light" onClick={()=>setTab('meetings')}>Create a meeting <span>→</span></button></div><div className="welcome-art"><div className="art-circle circle-one"/><div className="art-circle circle-two"/><div className="art-calendar"><b>MEETING</b><strong>R1</strong><small>Community first</small></div></div></section>
          <div className="section-heading"><div><h2>Workspace shortcuts</h2><p>Jump straight into the task you need.</p></div></div>
          <div className="shortcut-grid">
            <button className="shortcut-card" onClick={()=>setTab('members')}><span className="shortcut-icon blue">♙</span><strong>Member directory</strong><small>Import and manage the resident master</small><span className="card-arrow">↗</span></button>
            <button className="shortcut-card" onClick={()=>setTab('meetings')}><span className="shortcut-icon violet">▣</span><strong>General meetings</strong><small>Create meetings and verify attendees</small><span className="card-arrow">↗</span></button>
            <button className="shortcut-card" onClick={()=>setTab('polls')}><span className="shortcut-icon amber">☷</span><strong>Polls & questions</strong><small>Collect member input and track responses</small><span className="card-arrow">↗</span></button>
            <button className="shortcut-card" onClick={()=>setTab('live')}><span className="shortcut-icon green">◉</span><strong>Live meeting room</strong><small>Open audio and video controls</small><span className="card-arrow">↗</span></button>
          </div>
          <div className="info-banner"><span>✦</span><div><strong>Getting started</strong><p>First import your society member Excel file. Then create a meeting and share its ID with members.</p></div><button onClick={()=>setTab('members')}>Set up members →</button></div>
        </>}
        {tab==='members' && <div className="page-grid">
          <section className="surface-card"><div className="card-heading"><div><span className="section-icon blue">♙</span><div><h2>Member master</h2><p>Keep your resident directory in sync.</p></div></div><span className="soft-tag">ADMIN</span></div>
            <div className="field-group"><label>Admin key</label><input type="password" value={adminKey} onChange={e=>setAdminKey(e.target.value)} placeholder="Enter your admin key" autoComplete="current-password"/></div>
            <div className="upload-zone"><div className="upload-symbol">↑</div><strong>{file?file.name:'Upload member workbook'}</strong><p>Choose the Excel file containing your configured Members sheet.</p><label className="button button-outline file-button">Choose Excel file<input type="file" accept=".xlsx,.xls" onChange={e=>setFile(e.target.files?.[0]||null)}/></label><small>Accepted formats: XLSX, XLS</small></div>
            <button className="button button-primary full-button" onClick={upload} disabled={!file||!adminKey.trim()}>Upload and sync members</button>
            {importResult&&<pre className="result-output">{importResult}</pre>}
          </section>
          <aside className="surface-card help-card"><span className="help-icon">i</span><h3>Before you upload</h3><p>The workbook is treated as the master list. Existing members missing from the uploaded workbook may be deactivated.</p><ul><li>Check the sheet name and column mapping.</li><li>Ensure MyGate IDs and flat numbers are correct.</li><li>Keep one primary owner per flat.</li></ul><div className="subtle-note">Use dummy resident data while testing this preview.</div></aside>
        </div>}
        {tab==='meetings' && <div className="page-grid">
          <section className="surface-card"><div className="card-heading"><div><span className="section-icon violet">▣</span><div><h2>Create a meeting</h2><p>Set up a new society meeting.</p></div></div><span className="soft-tag">HOST</span></div>
            <div className="field-group"><label>Meeting title</label><input value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Monthly General Meeting"/></div>
            <button className="button button-primary" onClick={createMeeting} disabled={!title.trim()||!adminKey.trim()}>Create meeting <span>→</span></button>
            {meetingId&&<div className="created-panel"><span className="success-check">✓</span><div><strong>Meeting ID: {meetingId}</strong><small>Share this ID with eligible members to join.</small></div><button className="copy-button" onClick={()=>navigator.clipboard?.writeText(meetingId)}>Copy ID</button></div>}
            <div className="subtle-note">Creating a meeting requires the admin key and a connected backend.</div>
          </section>
          <section className="surface-card"><div className="card-heading"><div><span className="section-icon green">♧</span><div><h2>Member check-in</h2><p>Verify a member against the society master.</p></div></div></div>
            <div className="field-group"><label>Meeting ID</label><input value={meetingId} onChange={e=>setMeetingId(e.target.value)} placeholder="Enter meeting ID"/></div>
            <div className="field-row"><div className="field-group"><label>MyGate ID</label><input value={mygateId} onChange={e=>setMygateId(e.target.value)} placeholder="MyGate ID"/></div><div className="field-group"><label>Flat number</label><input value={flat} onChange={e=>setFlat(e.target.value)} placeholder="R1-101"/></div></div>
            <button className="button button-outline" onClick={join} disabled={!meetingId.trim()||!mygateId.trim()||!flat.trim()}>Verify and join</button>
            {joined&&<div className="joined-indicator"><span/> Member verified for this meeting</div>}
          </section>
        </div>}
        {tab==='polls' && <div className="page-grid">
          <section className="surface-card"><div className="card-heading"><div><span className="section-icon amber">☷</span><div><h2>Polls & voting</h2><p>Ask members for their opinion.</p></div></div><span className="soft-tag">HOST</span></div>
            <div className="field-group"><label>Meeting ID</label><input value={meetingId} onChange={e=>setMeetingId(e.target.value)} placeholder="Create or enter a meeting ID"/></div>
            <div className="field-group"><label>Poll question</label><input value={pollQuestion} onChange={e=>setPollQuestion(e.target.value)} placeholder="What should the society decide?"/></div>
            <div className="field-group"><label>Answer options <small>One option per line</small></label><textarea value={options} onChange={e=>setOptions(e.target.value)} rows={4}/></div>
            <button className="button button-primary" onClick={createPoll} disabled={!meetingId.trim()||!pollQuestion.trim()||!adminKey.trim()}>Create poll</button>
            {pollId&&<div className="created-panel"><div><strong>Poll ID: {pollId}</strong>{createdOptions.map(option=><small key={option.id}>{option.text} · Option ID {option.id}</small>)}</div><button className="copy-button" onClick={()=>navigator.clipboard?.writeText(pollId)}>Copy ID</button></div>}
            <div className="divider-line"/>
            <h3 className="subheading">Cast a vote</h3>
            <div className="field-row"><div className="field-group"><label>Poll ID</label><input value={pollId} onChange={e=>setPollId(e.target.value)} placeholder="Poll ID"/></div><div className="field-group"><label>Option ID</label><input value={optionId} onChange={e=>setOptionId(e.target.value)} placeholder="Option ID"/></div></div>
            <button className="button button-outline" onClick={vote} disabled={!joined||!pollId||!optionId}>Submit vote</button>
          </section>
          <section className="surface-card"><div className="card-heading"><div><span className="section-icon blue">☏</span><div><h2>Member questions</h2><p>Collect questions for the meeting host.</p></div></div></div>
            <div className="field-group"><label>Your question</label><textarea value={question} onChange={e=>setQuestion(e.target.value)} rows={4} placeholder="Write your question here..."/></div>
            <button className="button button-primary" onClick={submitQuestion} disabled={!joined||!question.trim()}>Submit question</button>
            <div className="divider-line"/>
            <div className="inline-heading"><h3 className="subheading">Question queue</h3><button className="text-button" onClick={loadQuestions} disabled={!meetingId}>Refresh ↻</button></div>
            {questions.length===0?<p className="empty-state">No questions loaded yet. Refresh to check the queue.</p>:questions.map(q=><article className="question-row" key={q.id}><div><strong>{q.member_name||q.flat_number}</strong><p>{q.question}</p><small>{q.answered?'Answered':'Pending'}</small></div>{!q.answered&&<button className="button button-outline compact" onClick={()=>markAnswered(q.id)}>Mark answered</button>}</article>)}
          </section>
          <section className="surface-card results-card"><div className="inline-heading"><div><h2>Poll results</h2><p>Refresh to see the latest vote count.</p></div><button className="button button-outline compact" onClick={loadResults} disabled={!pollId}>Refresh results</button></div>
            {pollResults.length===0?<p className="empty-state">No poll results loaded.</p>:pollResults.map(result=><div className="result-row" key={result.id}><span>{result.option_text}</span><strong>{result.votes} votes</strong></div>)}
            <button className="text-button close-poll" onClick={closePoll} disabled={!pollId||!adminKey.trim()}>Close this poll</button>
          </section>
        </div>}
        {tab==='live' && <section className="surface-card live-card"><div className="card-heading"><div><span className="section-icon green">◉</span><div><h2>Live meeting room</h2><p>Audio and video controls for an admitted member.</p></div></div><span className={liveRoom?'live-tag':'soft-tag'}>{liveRoom?'CONNECTED':'NOT CONNECTED'}</span></div>
          <div className="live-stage"><div className="live-stage-icon">◉</div><strong>{liveRoom?'You are connected':'Your meeting room is waiting'}</strong><p>{liveRoom?'Your live media tracks will appear below.':'Join and verify a meeting before connecting to the live room.'}</p></div>
          <div className="field-row"><div className="field-group"><label>Meeting ID</label><input value={meetingId} onChange={e=>setMeetingId(e.target.value)} placeholder="Meeting ID"/></div><div className="field-group"><label>Member</label><input value={joined?flat:'Not verified'} readOnly/></div></div>
          <div className="live-actions"><button className="button button-primary" onClick={connectLiveMeeting} disabled={!joined||!!liveRoom}>Join live room</button><button className="button button-outline" disabled={!liveRoom} onClick={()=>liveRoom?.localParticipant.setCameraEnabled(!liveRoom.localParticipant.isCameraEnabled)}>Camera on / off</button><button className="button button-outline" disabled={!liveRoom} onClick={()=>liveRoom?.localParticipant.setMicrophoneEnabled(!liveRoom.localParticipant.isMicrophoneEnabled)}>Mic on / off</button><button className="button button-outline" disabled={!liveRoom} onClick={()=>liveRoom?.localParticipant.setScreenShareEnabled(!liveRoom.localParticipant.isScreenShareEnabled)}>Share screen</button><button className="button button-danger" disabled={!liveRoom} onClick={disconnectLiveMeeting}>Leave room</button></div>
          <p className="media-status">{mediaStatus}</p><div ref={roomContainer} className="video-grid"/>
          <div className="subtle-note">LiveKit credentials and a deployed backend must be configured before live video can connect. Screen sharing may not be supported by iPhone Safari.</div>
        </section>}
        <footer className="page-footer">SocietyMeet <span>·</span> Community management preview <span>·</span> Some features require backend configuration.</footer>
      </div>
    </main>
  </div>;
}
