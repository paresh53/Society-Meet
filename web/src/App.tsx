import { useEffect, useRef, useState } from 'react';

type Tab = 'overview' | 'members' | 'meetings' | 'polls' | 'live';
type Member = { id: string; name: string; flat: string; role: 'Owner' | 'Tenant'; active: boolean };
type Meeting = { id: string; title: string; createdAt: string };
type Question = { id: string; text: string; flat: string; answered: boolean };
type Poll = { id: string; question: string; options: { id: string; text: string; votes: number }[]; closed: boolean };

const nav: { id: Tab; label: string; icon: string }[] = [
  { id: 'overview', label: 'Overview', icon: '◫' },
  { id: 'members', label: 'Members', icon: '♙' },
  { id: 'meetings', label: 'Meetings', icon: '▣' },
  { id: 'polls', label: 'Polls & Q&A', icon: '☷' },
  { id: 'live', label: 'Live meeting', icon: '◉' },
];
const demoMeeting: Meeting = { id: 'GM-2026-001', title: 'Society General Meeting', createdAt: 'Demo meeting' };
const seedMembers: Member[] = [
  { id: 'O12345', name: 'Amit Sharma', flat: 'R1-101', role: 'Owner', active: true },
  { id: 'T12346', name: 'Neha Sharma', flat: 'R1-101', role: 'Tenant', active: true },
  { id: 'O12347', name: 'Rahul Verma', flat: 'R1-102', role: 'Owner', active: true },
  { id: 'O12348', name: 'Priya Singh', flat: 'R1-201', role: 'Owner', active: true },
  { id: 'T12349', name: 'Karan Mehta', flat: 'R1-202', role: 'Tenant', active: true },
];
const readStore = <T,>(key: string, fallback: T): T => {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback; }
  catch { return fallback; }
};
const makeId = () => Math.random().toString(36).slice(2, 9).toUpperCase();

export default function App() {
  const [tab, setTab] = useState<Tab>('overview');
  const [members, setMembers] = useState<Member[]>(() => readStore('sm-members', seedMembers));
  const [meetings, setMeetings] = useState<Meeting[]>(() => { const saved = readStore<Meeting[]>('sm-meetings', []); return saved.some(m => m.id === demoMeeting.id) ? saved : [demoMeeting, ...saved]; });
  const [questions, setQuestions] = useState<Question[]>(() => readStore('sm-questions', []));
  const [polls, setPolls] = useState<Poll[]>(() => readStore('sm-polls', []));
  const [title, setTitle] = useState('Society General Meeting');
  const [meetingId, setMeetingId] = useState('GM-2026-001');
  const [memberId, setMemberId] = useState('O12345');
  const [flat, setFlat] = useState('R1-101');
  const [joined, setJoined] = useState(false);
  const [status, setStatus] = useState('Demo mode: data is saved in this browser only.');
  const [pollQuestion, setPollQuestion] = useState('');
  const [options, setOptions] = useState('Yes\nNo');
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [questionText, setQuestionText] = useState('');
  const [fileName, setFileName] = useState('');
  const [cameraOn, setCameraOn] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => { localStorage.setItem('sm-members', JSON.stringify(members)); }, [members]);
  useEffect(() => { localStorage.setItem('sm-meetings', JSON.stringify(meetings)); }, [meetings]);
  useEffect(() => { localStorage.setItem('sm-questions', JSON.stringify(questions)); }, [questions]);
  useEffect(() => { localStorage.setItem('sm-polls', JSON.stringify(polls)); }, [polls]);

  useEffect(() => { if (videoRef.current && cameraStreamRef.current) videoRef.current.srcObject = cameraStreamRef.current; }, [cameraOn]);
  useEffect(() => () => { cameraStreamRef.current?.getTracks().forEach(track => track.stop()); micStreamRef.current?.getTracks().forEach(track => track.stop()); }, []);

  const activeMeeting = meetings.find(m => m.id === meetingId);
  const pageTitle = nav.find(item => item.id === tab)?.label ?? 'Overview';
  function createMeeting() {
    if (!title.trim()) { setStatus('Meeting title is required.'); return; }
    const meeting = { id: 'GM-' + new Date().getFullYear() + '-' + makeId(), title: title.trim(), createdAt: new Date().toLocaleString() };
    setMeetings(current => [meeting, ...current.filter(m => m.id !== meeting.id)]); setMeetingId(meeting.id); setJoined(false);
    setStatus('Meeting created successfully. Meeting ID has been generated and filled automatically: ' + meeting.id);
  }
  function joinMeeting() {
    const member = members.find(m => m.id.toLowerCase() === memberId.trim().toLowerCase() && m.flat.toLowerCase() === flat.trim().toLowerCase() && m.active);
    if (!activeMeeting) { setJoined(false); setStatus('Select a meeting first. The demo meeting is preselected as GM-2026-001.'); return; }
    if (!member) { setJoined(false); setStatus('Member not found. Try demo credentials O12345 and R1-101, or reset sample members.'); return; }
    setJoined(true); setStatus('Verified and joined as ' + member.name + ' · ' + member.role + ' · ' + member.flat);
  }
  async function testLiveRoom() {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('Live device test needs Chrome on HTTPS and camera/microphone support.');
        return;
      }
      // Request both devices together so Chrome can grant permissions and the test
      // can confirm that the camera and microphone actually start.
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      cameraStreamRef.current?.getTracks().forEach(track => track.stop());
      micStreamRef.current?.getTracks().forEach(track => track.stop());
      const videoTracks = stream.getVideoTracks();
      const audioTracks = stream.getAudioTracks();
      cameraStreamRef.current = new MediaStream(videoTracks);
      micStreamRef.current = new MediaStream(audioTracks);
      setCameraOn(videoTracks.length > 0);
      setMicOn(audioTracks.length > 0);
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cameras = devices.filter(d => d.kind === 'videoinput').length;
      const microphones = devices.filter(d => d.kind === 'audioinput').length;
      setStatus('Live device test active: ' + cameras + ' camera(s) and ' + microphones + ' microphone(s) detected. Camera preview and microphone are enabled on this device only; broadcast is not configured.');
    } catch (error) {
      const name = error instanceof DOMException ? error.name : '';
      setStatus(name === 'NotAllowedError'
        ? 'Camera/microphone permission was denied. Allow both in Chrome site settings and retry.'
        : 'Live device test could not start. Check that a camera and microphone are connected, then retry.');
    }
  }

  async function toggleCamera() {
    if (cameraOn) { cameraStreamRef.current?.getTracks().forEach(track => track.stop()); cameraStreamRef.current = null; setCameraOn(false); setStatus('Camera preview turned off.'); return; }
    try { const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false }); cameraStreamRef.current = stream; setCameraOn(true); setStatus('Camera preview is on in this browser only; it is not being broadcast to other participants.'); }
    catch (error) { setStatus('Camera could not start. Check browser camera permission and try again.'); }
  }
  async function toggleMic() {
    if (micOn) { micStreamRef.current?.getTracks().forEach(track => track.stop()); micStreamRef.current = null; setMicOn(false); setStatus('Microphone turned off.'); return; }
    try { micStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true, video: false }); setMicOn(true); setStatus('Microphone permission is active locally; audio is not being broadcast.'); }
    catch (error) { setStatus('Microphone could not start. Check browser microphone permission and try again.'); }
  }

  function addPoll() {
    const values = options.split('\n').map(x => x.trim()).filter(Boolean);
    if (!meetingId || !pollQuestion.trim() || values.length < 2) { setStatus('Enter a meeting, poll question and at least two options.'); return; }
    const poll: Poll = { id: makeId(), question: pollQuestion.trim(), options: values.map(text => ({ id: makeId(), text, votes: 0 })), closed: false };
    setPolls(current => [poll, ...current]); setPollQuestion(''); setStatus('Poll created in this browser.');
  }
  function castVote(pollId: string) {
    if (!joined) { setStatus('Join the meeting first using O12345 and R1-101.'); return; }
    if (polls.find(p => p.id === pollId)?.closed) { setStatus('This poll is closed.'); return; }
    const selectedOption = selectedOptions[pollId];
    if (!selectedOption) { setStatus('Choose an option first.'); return; }
    const poll = polls.find(p => p.id === pollId);
    if (!poll || !poll.options.some(o => o.id === selectedOption)) { setStatus('Choose an option for this poll before voting.'); return; }
    setPolls(current => current.map(p => p.id === pollId && !p.closed ? { ...p, options: p.options.map(o => o.id === selectedOption ? { ...o, votes: o.votes + 1 } : o) } : p));
    setStatus('Vote saved locally.'); setSelectedOptions(current => ({ ...current, [pollId]: '' }));
  }
  function addQuestion() {
    if (!joined || !questionText.trim()) { setStatus('Join the meeting and enter your question first.'); return; }
    setQuestions(current => [{ id: makeId(), text: questionText.trim(), flat, answered: false }, ...current]);
    setQuestionText(''); setStatus('Question added to the local host queue.');
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand-lockup" href="#" onClick={e => { e.preventDefault(); setTab('overview'); }}>
        <span className="brand-mark">S</span><span><strong>SocietyMeet</strong><small>COMMUNITY PORTAL</small></span>
      </a>
      <div className="side-caption">WORKSPACE</div>
      <nav className="side-nav" aria-label="Main navigation">
        {nav.map(item => <button key={item.id} className={tab === item.id ? 'nav-item active' : 'nav-item'} onClick={() => setTab(item.id)}><span className="nav-icon">{item.icon}</span>{item.label}{tab === item.id && <span className="nav-indicator" />}</button>)}
      </nav>
      <div className="sidebar-bottom"><div className="society-avatar">R1</div><div><strong>My Society</strong><small>Browser demo workspace</small></div><span className="online-dot" /></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div><div className="breadcrumb">Workspace <span>/</span> {pageTitle}</div><h1>{pageTitle}</h1></div><div className="topbar-right"><span className="preview-pill"><i /> Local demo · browser storage</span><div className="profile-chip">A<span>Admin</span></div></div></header>
      <nav className="mobile-nav" aria-label="Main navigation">{nav.map(item => <button key={item.id} className={tab === item.id ? 'mobile-tab active' : 'mobile-tab'} onClick={() => setTab(item.id)}>{item.icon} {item.label}</button>)}</nav>
      <div className="content">
        {status && <div className="notice" role="status"><span>ⓘ</span><div>{status}</div><button aria-label="Dismiss message" onClick={() => setStatus('')}>×</button></div>}
        {tab === 'overview' && <>
          <section className="welcome-card"><div><span className="kicker">SOCIETY MANAGEMENT · LOCAL DEMO</span><h2>Good to see you.</h2><p>Try meetings, member verification, polls and questions. No backend or account connection needed.</p><button className="button button-light" onClick={() => setTab('meetings')}>Create a meeting <span>→</span></button></div><div className="welcome-art"><div className="art-circle circle-one" /><div className="art-circle circle-two" /><div className="art-calendar"><b>MEETING</b><strong>R1</strong><small>Community first</small></div></div></section>
          <div className="section-heading"><div><h2>Workspace shortcuts</h2><p>Jump straight into the task you need.</p></div></div>
          <div className="shortcut-grid">
            <button className="shortcut-card" onClick={() => setTab('members')}><span className="shortcut-icon blue">♙</span><strong>Member directory</strong><small>{members.length} sample residents loaded in this browser</small><span className="card-arrow">↗</span></button>
            <button className="shortcut-card" onClick={() => setTab('meetings')}><span className="shortcut-icon violet">▣</span><strong>General meetings</strong><small>{meetings.length} meetings created locally</small><span className="card-arrow">↗</span></button>
            <button className="shortcut-card" onClick={() => setTab('polls')}><span className="shortcut-icon amber">☷</span><strong>Polls & questions</strong><small>Create polls and collect questions</small><span className="card-arrow">↗</span></button>
            <button className="shortcut-card" onClick={() => setTab('live')}><span className="shortcut-icon green">◉</span><strong>Live meeting room</strong><small>Demo placeholder; video needs a server</small><span className="card-arrow">↗</span></button>
          </div>
          <div className="info-banner"><span>✦</span><div><strong>Demo data only</strong><p>Changes are saved in this browser using local storage. They are not shared with other devices or users.</p></div><button onClick={() => setTab('members')}>View members →</button></div>
        </>}
        {tab === 'members' && <div className="page-grid">
          <section className="surface-card"><div className="card-heading"><div><span className="section-icon blue">♙</span><div><h2>Member master</h2><p>Sample member records for local testing.</p></div></div><span className="soft-tag">DEMO DATA</span></div>
            <div className="subtle-note">Excel upload is temporarily replaced with these hard-coded sample residents. No real resident information is used.</div>
            <div className="field-group"><label>Choose a file (preview only)</label><input type="file" accept=".xlsx,.xls,.csv" onChange={e => setFileName(e.target.files?.[0]?.name || '')} /></div>
            {fileName && <p className="empty-state">Selected: {fileName}. File import is not connected in local demo mode.</p>}
            <div className="result-output">{members.map(m => m.id + ' · ' + m.name + ' · ' + m.flat + ' · ' + m.role).join('\n')}</div>
            <button className="button button-outline" onClick={() => { setMembers(seedMembers); setStatus('Sample member list restored.'); }}>Reset sample members</button>
          </section>
          <aside className="surface-card help-card"><span className="help-icon">i</span><h3>Test login details</h3><p>Use one of these sample combinations in Member check-in.</p><ul>{members.map(m => <li key={m.id}>{m.id} — {m.flat} ({m.role})</li>)}</ul><div className="subtle-note">These are fake demo values, not actual MyGate records.</div></aside>
        </div>}
        {tab === 'meetings' && <div className="page-grid">
          <section className="surface-card"><div className="card-heading"><div><span className="section-icon violet">▣</span><div><h2>Create a meeting</h2><p>Set up a meeting in this browser.</p></div></div><span className="soft-tag">LOCAL</span></div>
            <div className="field-group"><label>Meeting title</label><input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Monthly General Meeting" /></div>
            <div className="field-group"><label>Meeting ID · auto-filled demo ID</label><input value={meetingId} readOnly /></div>
            <button type="button" className="button button-primary" onClick={createMeeting}>Create meeting <span>→</span></button>
            {meetings.length > 0 && <><div className="divider-line" /><h3 className="subheading">Created meetings</h3>{meetings.map(m => <div className="created-panel" key={m.id}><div><strong>{m.title}</strong><small>ID: {m.id} · {m.createdAt}</small></div><button type="button" className="copy-button" aria-pressed={meetingId === m.id} onClick={() => { setMeetingId(m.id); setJoined(false); setStatus('Meeting selected: ' + m.title + ' (' + m.id + '). You can now verify and join.'); }}>{meetingId === m.id ? 'Selected ✓' : 'Select meeting'}</button></div>)}</>}
          </section>
          <section className="surface-card"><div className="card-heading"><div><span className="section-icon green">♧</span><div><h2>Member check-in</h2><p>Verify using the sample member master.</p></div></div></div>
            <div className="field-group"><label>Meeting</label><select value={meetingId} onChange={e => { setMeetingId(e.target.value); setJoined(false); }}><option value="">Select meeting</option>{meetings.map(m => <option key={m.id} value={m.id}>{m.title} · {m.id}</option>)}</select></div>
            <div className="field-row"><div className="field-group"><label>MyGate ID · auto-filled</label><input value={memberId} onChange={e => setMemberId(e.target.value)} placeholder="e.g. O12345" /></div><div className="field-group"><label>Flat number · auto-filled</label><input value={flat} onChange={e => setFlat(e.target.value)} placeholder="R1-101" /></div></div>
            <button className="button button-outline" onClick={joinMeeting} >Verify and join</button>
            {joined && <div className="joined-indicator"><span /> Member verified for this meeting</div>}
          </section>
        </div>}
        {tab === 'polls' && <div className="page-grid">
          <section className="surface-card"><div className="card-heading"><div><span className="section-icon amber">☷</span><div><h2>Polls & voting</h2><p>Create a local demo poll.</p></div></div><span className="soft-tag">LOCAL</span></div>
            <div className="field-group"><label>Meeting</label><select value={meetingId} onChange={e => setMeetingId(e.target.value)}><option value="">Select meeting</option>{meetings.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}</select></div>
            <div className="field-group"><label>Poll question</label><input value={pollQuestion} onChange={e => setPollQuestion(e.target.value)} placeholder="What should the society decide?" /></div>
            <div className="field-group"><label>Answer options <small>One option per line</small></label><textarea value={options} onChange={e => setOptions(e.target.value)} rows={4} /></div>
            <button className="button button-primary" onClick={addPoll} >Create poll</button>
            <div className="divider-line" /><h3 className="subheading">Active and previous polls</h3>
            {polls.length === 0 ? <p className="empty-state">No polls created yet.</p> : polls.map(p => <article className="question-row" key={p.id}><div><strong>{p.question}</strong><small>{p.closed ? 'Closed' : 'Open'} · {p.id}</small>{p.options.map(o => <div className="result-row" key={o.id}><label><input type="radio" name={'vote-' + p.id} checked={selectedOptions[p.id] === o.id} onChange={() => setSelectedOptions(current => ({ ...current, [p.id]: o.id }))}  /> {o.text}</label><strong>{o.votes} votes</strong></div>)}</div><div className="live-actions"><button className="button button-outline compact" onClick={() => castVote(p.id)} >Vote</button><button className="button button-outline compact" onClick={() => setPolls(current => current.map(x => x.id === p.id ? { ...x, closed: true } : x))} disabled={p.closed}>Close</button></div></article>)}
          </section>
          <section className="surface-card"><div className="card-heading"><div><span className="section-icon blue">☏</span><div><h2>Member questions</h2><p>Questions from the joined sample member.</p></div></div></div>
            <div className="field-group"><label>Your question</label><textarea value={questionText} onChange={e => setQuestionText(e.target.value)} rows={4} placeholder="Write your question here..." /></div>
            <button className="button button-primary" onClick={addQuestion} >Submit question</button>
            <div className="divider-line" /><h3 className="subheading">Question queue</h3>
            {questions.length === 0 ? <p className="empty-state">No questions submitted yet.</p> : questions.map(q => <article className="question-row" key={q.id}><div><strong>{q.flat}</strong><p>{q.text}</p><small>{q.answered ? 'Answered' : 'Pending'}</small></div>{!q.answered && <button className="button button-outline compact" onClick={() => setQuestions(current => current.map(x => x.id === q.id ? { ...x, answered: true } : x))}>Mark answered</button>}</article>)}
          </section>
        </div>}
        {tab === 'live' && <section className="surface-card live-card"><div className="card-heading"><div><span className="section-icon green">◉</span><div><h2>Live meeting room</h2><p>Camera and microphone controls · local device test</p></div></div><span className="soft-tag">LOCAL TEST</span></div>
          <div className="live-stage">
            {cameraOn ? <video ref={videoRef} autoPlay muted playsInline className="camera-preview" /> : <div className="live-stage-icon">◉</div>}
            <strong>{cameraOn ? 'Camera preview is on' : 'Camera is off'}</strong>
            <p>Camera and microphone can be tested on this device. This demo does not stream to other participants.</p>
          </div>
          <div className="live-actions">
            <button type="button" className={cameraOn ? "button button-primary" : "button button-outline"} onClick={toggleCamera}>{cameraOn ? 'Turn camera off' : 'Turn camera on'}</button>
            <button type="button" className={micOn ? "button button-primary" : "button button-outline"} onClick={toggleMic}>{micOn ? 'Turn microphone off' : 'Turn microphone on'}</button>
            <button type="button" className="button button-outline" onClick={testLiveRoom}>Test live room</button>
          </div>
          <p className="media-status">Camera: {cameraOn ? 'On' : 'Off'} · Microphone: {micOn ? 'On' : 'Off'} · Broadcast: Not configured</p>
          <div className="subtle-note">Allow camera or microphone permission when Chrome asks. These controls test your device locally; they do not publish audio/video to a meeting.</div>
        </section>}
        <footer className="page-footer">SocietyMeet <span>·</span> Local browser demo <span>·</span> Data stays in this browser.</footer>
      </div>
    </main>
  </div>;
}
