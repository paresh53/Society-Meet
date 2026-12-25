import { useEffect, useState } from 'react';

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
  const [meetings, setMeetings] = useState<Meeting[]>(() => { const saved = readStore<Meeting[]>('sm-meetings', []); return saved.length ? saved : [demoMeeting]; });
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
  const [selectedOption, setSelectedOption] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [fileName, setFileName] = useState('');

  useEffect(() => { localStorage.setItem('sm-members', JSON.stringify(members)); }, [members]);
  useEffect(() => { localStorage.setItem('sm-meetings', JSON.stringify(meetings)); }, [meetings]);
  useEffect(() => { localStorage.setItem('sm-questions', JSON.stringify(questions)); }, [questions]);
  useEffect(() => { localStorage.setItem('sm-polls', JSON.stringify(polls)); }, [polls]);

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
    if (!activeMeeting) { setStatus('Select or create a meeting first.'); return; }
    if (!member) { setJoined(false); setStatus('Member not found. Use a sample MyGate ID and matching flat number from Members.'); return; }
    setJoined(true); setStatus('Verified and joined as ' + member.name + ' · ' + member.role + ' · ' + member.flat);
  }
  function addPoll() {
    const values = options.split('\n').map(x => x.trim()).filter(Boolean);
    if (!meetingId || !pollQuestion.trim() || values.length < 2) { setStatus('Enter a meeting, poll question and at least two options.'); return; }
    const poll: Poll = { id: makeId(), question: pollQuestion.trim(), options: values.map(text => ({ id: makeId(), text, votes: 0 })), closed: false };
    setPolls(current => [poll, ...current]); setPollQuestion(''); setStatus('Poll created in this browser.');
  }
  function castVote(pollId: string) {
    if (!joined) { setStatus('Join the meeting with a sample member before voting.'); return; }
    if (!selectedOption) { setStatus('Choose an option first.'); return; }
    setPolls(current => current.map(p => p.id === pollId && !p.closed ? { ...p, options: p.options.map(o => o.id === selectedOption ? { ...o, votes: o.votes + 1 } : o) } : p));
    setStatus('Vote saved locally.'); setSelectedOption('');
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
            {meetings.length > 0 && <><div className="divider-line" /><h3 className="subheading">Created meetings</h3>{meetings.map(m => <div className="created-panel" key={m.id}><div><strong>{m.title}</strong><small>ID: {m.id} · {m.createdAt}</small></div><button className="copy-button" onClick={() => { setMeetingId(m.id); setStatus('Selected meeting ' + m.id); }}>Select</button></div>)}</>}
          </section>
          <section className="surface-card"><div className="card-heading"><div><span className="section-icon green">♧</span><div><h2>Member check-in</h2><p>Verify using the sample member master.</p></div></div></div>
            <div className="field-group"><label>Meeting</label><select value={meetingId} onChange={e => { setMeetingId(e.target.value); setJoined(false); }}><option value="">Select meeting</option>{meetings.map(m => <option key={m.id} value={m.id}>{m.title} · {m.id}</option>)}</select></div>
            <div className="field-row"><div className="field-group"><label>MyGate ID · auto-filled</label><input value={memberId} onChange={e => setMemberId(e.target.value)} placeholder="e.g. O12345" /></div><div className="field-group"><label>Flat number · auto-filled</label><input value={flat} onChange={e => setFlat(e.target.value)} placeholder="R1-101" /></div></div>
            <button className="button button-outline" onClick={joinMeeting} disabled={!meetingId || !memberId.trim() || !flat.trim()}>Verify and join</button>
            {joined && <div className="joined-indicator"><span /> Member verified for this meeting</div>}
          </section>
        </div>}
        {tab === 'polls' && <div className="page-grid">
          <section className="surface-card"><div className="card-heading"><div><span className="section-icon amber">☷</span><div><h2>Polls & voting</h2><p>Create a local demo poll.</p></div></div><span className="soft-tag">LOCAL</span></div>
            <div className="field-group"><label>Meeting</label><select value={meetingId} onChange={e => setMeetingId(e.target.value)}><option value="">Select meeting</option>{meetings.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}</select></div>
            <div className="field-group"><label>Poll question</label><input value={pollQuestion} onChange={e => setPollQuestion(e.target.value)} placeholder="What should the society decide?" /></div>
            <div className="field-group"><label>Answer options <small>One option per line</small></label><textarea value={options} onChange={e => setOptions(e.target.value)} rows={4} /></div>
            <button className="button button-primary" onClick={addPoll} disabled={!meetingId || !pollQuestion.trim()}>Create poll</button>
            <div className="divider-line" /><h3 className="subheading">Active and previous polls</h3>
            {polls.length === 0 ? <p className="empty-state">No polls created yet.</p> : polls.map(p => <article className="question-row" key={p.id}><div><strong>{p.question}</strong><small>{p.closed ? 'Closed' : 'Open'} · {p.id}</small>{p.options.map(o => <div className="result-row" key={o.id}><label><input type="radio" name={'vote-' + p.id} checked={selectedOption === o.id} onChange={() => setSelectedOption(o.id)} disabled={p.closed} /> {o.text}</label><strong>{o.votes} votes</strong></div>)}</div><div className="live-actions"><button className="button button-outline compact" onClick={() => castVote(p.id)} disabled={p.closed}>Vote</button><button className="button button-outline compact" onClick={() => setPolls(current => current.map(x => x.id === p.id ? { ...x, closed: true } : x))} disabled={p.closed}>Close</button></div></article>)}
          </section>
          <section className="surface-card"><div className="card-heading"><div><span className="section-icon blue">☏</span><div><h2>Member questions</h2><p>Questions from the joined sample member.</p></div></div></div>
            <div className="field-group"><label>Your question</label><textarea value={questionText} onChange={e => setQuestionText(e.target.value)} rows={4} placeholder="Write your question here..." /></div>
            <button className="button button-primary" onClick={addQuestion} disabled={!joined || !questionText.trim()}>Submit question</button>
            <div className="divider-line" /><h3 className="subheading">Question queue</h3>
            {questions.length === 0 ? <p className="empty-state">No questions submitted yet.</p> : questions.map(q => <article className="question-row" key={q.id}><div><strong>{q.flat}</strong><p>{q.text}</p><small>{q.answered ? 'Answered' : 'Pending'}</small></div>{!q.answered && <button className="button button-outline compact" onClick={() => setQuestions(current => current.map(x => x.id === q.id ? { ...x, answered: true } : x))}>Mark answered</button>}</article>)}
          </section>
        </div>}
        {tab === 'live' && <section className="surface-card live-card"><div className="card-heading"><div><span className="section-icon green">◉</span><div><h2>Live meeting room</h2><p>Live audio/video is not part of this hard-coded demo.</p></div></div><span className="soft-tag">NOT CONFIGURED</span></div>
          <div className="live-stage"><div className="live-stage-icon">◉</div><strong>Demo mode is ready</strong><p>Meeting creation, member verification, polls and Q&A work locally. Live video needs a separate media server.</p></div>
          <div className="subtle-note">No camera or microphone will be accessed in this demo.</div>
        </section>}
        <footer className="page-footer">SocietyMeet <span>·</span> Local browser demo <span>·</span> Data stays in this browser.</footer>
      </div>
    </main>
  </div>;
}
