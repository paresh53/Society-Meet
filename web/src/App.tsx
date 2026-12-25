import { useRef, useState } from 'react';
import { Room, RoomEvent, Track } from 'livekit-client';

const API = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

async function api(path: string, init?: RequestInit) {
  const response = await fetch(API + path, init);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message || body.error || 'Request failed');
  return body;
}

export default function App() {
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
      await loadQuestions();
      setStatus('Question marked as answered.');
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
      const credentials = await api('/api/meetings/'+meetingId+'/livekit-token', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({mygateId,flatNumber:flat})
      });
      const room = new Room({ adaptiveStream:true, dynacast:true });
      room.on(RoomEvent.TrackSubscribed, (track) => {
        const element = track.attach();
        element.style.width = 'min(100%, 420px)';
        element.style.maxHeight = '280px';
        element.style.objectFit = 'cover';
        element.style.borderRadius = '12px';
        roomContainer.current?.appendChild(element);
      });
      room.on(RoomEvent.TrackUnsubscribed, (track) => track.detach().forEach(element => element.remove()));
      room.on(RoomEvent.LocalTrackPublished, (publication) => {
        if (publication.track) {
          const element = publication.track.attach();
          element.style.width = 'min(100%, 420px)';
          element.style.maxHeight = '280px';
          element.style.objectFit = 'cover';
          element.style.borderRadius = '12px';
          roomContainer.current?.appendChild(element);
        }
      });
      await room.connect(credentials.serverUrl, credentials.token);
      await room.localParticipant.setCameraEnabled(true);
      await room.localParticipant.setMicrophoneEnabled(true);
      setLiveRoom(room);
      setMediaStatus('Connected to live meeting room: '+credentials.roomName+' ('+credentials.role+').');
    } catch(error) { setMediaStatus('Could not connect to LiveKit: '+String(error)); }
  }
  async function toggleCamera() {
    if (!liveRoom) return;
    await liveRoom.localParticipant.setCameraEnabled(!liveRoom.localParticipant.isCameraEnabled);
  }
  async function toggleMicrophone() {
    if (!liveRoom) return;
    await liveRoom.localParticipant.setMicrophoneEnabled(!liveRoom.localParticipant.isMicrophoneEnabled);
  }
  async function toggleScreenShare() {
    if (!liveRoom) return;
    await liveRoom.localParticipant.setScreenShareEnabled(!liveRoom.localParticipant.isScreenShareEnabled);
  }
  async function disconnectLiveMeeting() {
    if (liveRoom) await liveRoom.disconnect();
    setLiveRoom(null);
    if (roomContainer.current) roomContainer.current.replaceChildren();
    setMediaStatus('Disconnected from the live meeting.');
  }

  return <main>
    <header><div className="brand">SM</div><div><h1>SocietyMeet</h1><p>Society meetings, member access and live polls</p></div><span className="tag">MVP</span></header>
    <section className="hero"><div><span className="eyebrow">COMMUNITY MEETINGS, SIMPLIFIED</span><h2>One meeting. One verified voice per flat.</h2><p>Upload your member master, schedule a meeting and let eligible primary owners join.</p></div></section>
    <div className="grid">
      <section className="panel"><h3>1. Admin · Member master</h3><p className="muted">Upload the Excel file with the configured Members sheet and headers. The uploaded workbook is treated as the master list.</p>
        <label>Admin key<input type="password" value={adminKey} onChange={e=>setAdminKey(e.target.value)} placeholder="Enter admin key"/></label>
        <label>Excel workbook<input type="file" accept=".xlsx,.xls" onChange={e=>setFile(e.target.files?.[0]||null)}/></label>
        <button onClick={upload}>Upload and sync members</button>{importResult&&<pre>{importResult}</pre>}
      </section>
      <section className="panel"><h3>2. Host · Create meeting</h3>
        <label>Meeting title<input value={title} onChange={e=>setTitle(e.target.value)}/></label><button onClick={createMeeting}>Create meeting</button>
        {meetingId&&<p className="success">Meeting ID: {meetingId}</p>}
        <hr/><h3>3. Member · Join meeting</h3>
        <label>Meeting ID<input value={meetingId} onChange={e=>setMeetingId(e.target.value)} placeholder="Meeting ID"/></label>
        <label>MyGate ID<input value={mygateId} onChange={e=>setMygateId(e.target.value)} placeholder="Your MyGate ID"/></label>
        <label>Flat number<input value={flat} onChange={e=>setFlat(e.target.value)} placeholder="R1-101"/></label>
        <button className="secondary" onClick={join}>Verify and join</button>{status&&<p className="status">{status}</p>}
        <hr/><h3>4. Member · Ask a question</h3>
        <label>Question<textarea value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Type your question for the host"/></label>
        <button disabled={!joined||!question.trim()} onClick={submitQuestion}>Submit question</button>
        <button className="secondary" onClick={loadQuestions}>Refresh questions</button>
        {questions.map(q=><article className="question" key={q.id}><strong>{q.member_name||q.flat_number}</strong><p>{q.question}</p><small>{q.answered?'Answered':'Pending'}</small>{!q.answered&&<button className="secondary" onClick={()=>markAnswered(q.id)}>Mark answered</button>}</article>)}
      </section>
      <section className="panel"><h3>5. Host · Create a poll</h3>
        <label>Poll question<input value={pollQuestion} onChange={e=>setPollQuestion(e.target.value)} placeholder="What should the society decide?"/></label>
        <label>Options (one per line)<textarea value={options} onChange={e=>setOptions(e.target.value)} rows={4}/></label>
        <button disabled={!meetingId||!pollQuestion.trim()} onClick={createPoll}>Create poll</button>
        {pollId&&<><p className="success">Poll ID: {pollId}</p>{createdOptions.map(option=><p key={option.id}>{option.text} · Option ID: <strong>{option.id}</strong></p>)}</>}
        <hr/><h3>6. Member · Vote</h3>
        <label>Poll ID<input value={pollId} onChange={e=>setPollId(e.target.value)} placeholder="Poll ID"/></label>
        <label>Option ID<input value={optionId} onChange={e=>setOptionId(e.target.value)} placeholder="Option ID"/></label>
        <button className="secondary" disabled={!joined||!pollId||!optionId} onClick={vote}>Cast vote</button>
        <button className="secondary" onClick={loadResults}>Refresh poll results</button><button className="secondary" disabled={!pollId} onClick={closePoll}>Close poll</button>
        {pollResults.map(r=><p key={r.id}>{r.option_text}: <strong>{r.votes}</strong> votes (option ID {r.id})</p>)}
      </section>
      <section className="panel"><h3>7. Live meeting · Video and audio</h3>
        <p className="muted">Connects to the configured LiveKit server after your meeting attendance is verified.</p>
        <button disabled={!joined||!!liveRoom} onClick={connectLiveMeeting}>Join live video room</button>
        <div className="meeting-controls"><button className="secondary" disabled={!liveRoom} onClick={toggleCamera}>Camera on/off</button><button className="secondary" disabled={!liveRoom} onClick={toggleMicrophone}>Mic on/off</button><button className="secondary" disabled={!liveRoom} onClick={toggleScreenShare}>Share screen</button><button className="secondary" disabled={!liveRoom} onClick={disconnectLiveMeeting}>Leave room</button></div>
        <p className="muted">{mediaStatus}</p><div ref={roomContainer} className="video-grid"/></section>
    </div>
    <footer>Current MVP supports member import, meeting creation, join verification, questions and basic polls. Remote video rooms, host moderation, screen sharing, chat, secure member login and official-resolution voting are not implemented yet.</footer>
  </main>;
}
