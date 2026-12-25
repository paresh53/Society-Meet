package com.societymeet.api;
import com.societymeet.config.AppProperties;
import com.societymeet.service.MemberImportService;
import com.societymeet.service.LiveKitTokenService;
import java.time.LocalDateTime;
import java.util.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.dao.DuplicateKeyException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
@RestController
@RequestMapping("/api")
public class ApiController {
 private final JdbcTemplate db; private final MemberImportService importer; private final AppProperties props; private final LiveKitTokenService liveKit;
 public ApiController(JdbcTemplate db,MemberImportService importer,AppProperties props,LiveKitTokenService liveKit){this.db=db;this.importer=importer;this.props=props;this.liveKit=liveKit;}
 @PostMapping("/admin/members/import") public Map<String,Object> importMembers(@RequestHeader(value="X-Admin-Key",required=false) String key,@RequestParam("file") MultipartFile file) throws Exception {
  requireAdmin(key); return importer.importFile(file);
 }
 @GetMapping("/admin/members/count") public Map<String,Object> memberCount(@RequestHeader(value="X-Admin-Key",required=false) String key){requireAdmin(key);return Map.of("count",db.queryForObject("SELECT COUNT(*) FROM society_member",Integer.class));}
 @PostMapping("/meetings") public Map<String,Object> createMeeting(@RequestHeader(value="X-Admin-Key",required=false) String key,@Valid @RequestBody MeetingRequest req){
  requireAdmin(key);
  Long id=db.queryForObject("INSERT INTO meeting(title,description,scheduled_at) VALUES(?,?,?) RETURNING id",Long.class,req.title(),req.description(),req.scheduledAt());
  return Map.of("id",id,"title",req.title(),"status","SCHEDULED");
 }
 @PostMapping("/meetings/{meetingId}/join") public Map<String,Object> join(@PathVariable long meetingId,@Valid @RequestBody JoinRequest req){
  List<Map<String,Object>> rows=db.query("SELECT id,flat_number,member_name,member_role FROM society_member WHERE mygate_id=? AND flat_number=? AND active=TRUE AND (member_role='HOST' OR primary_owner=TRUE)",(rs,n)->{Map<String,Object> row=new HashMap<>();row.put("id",rs.getLong("id"));row.put("flat",rs.getString("flat_number"));row.put("name",Objects.toString(rs.getString("member_name"),""));row.put("role",rs.getString("member_role"));return row;},req.mygateId().trim(),req.flatNumber().trim());
  if(rows.isEmpty()) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"This MyGate ID is not an active primary owner for the supplied flat.");
  Map<String,Object> m=rows.get(0); long memberId=(long)m.get("id");
  try {db.update("INSERT INTO attendance(meeting_id,member_id,flat_number) VALUES(?,?,?)",meetingId,memberId,m.get("flat"));}
  catch(DuplicateKeyException ex){throw new ResponseStatusException(HttpStatus.CONFLICT,"A participant from this flat has already joined this meeting.");}
  return Map.of("joined",true,"memberName",m.get("name"),"flatNumber",m.get("flat"),"role",m.get("role"));
 }
 @PostMapping("/meetings/{meetingId}/livekit-token") public Map<String,String> liveKitToken(@PathVariable long meetingId,@Valid @RequestBody JoinRequest req){
  Long member=memberId(meetingId,req.mygateId(),req.flatNumber());
  Map<String,Object> profile=db.queryForMap("SELECT member_name,member_role FROM society_member WHERE id=?",member);
  String role=Objects.toString(profile.get("member_role"),"MEMBER");
  String name=Objects.toString(profile.get("member_name"),req.flatNumber());
  return liveKit.createToken("society-member-"+member,name,"society-meeting-"+meetingId,"HOST".equals(role));
 }
 @PostMapping("/meetings/{meetingId}/questions") public Map<String,Object> question(@PathVariable long meetingId,@Valid @RequestBody QuestionRequest req){
  Long member=memberId(meetingId,req.mygateId(),req.flatNumber());
  Long id=db.queryForObject("INSERT INTO meeting_question(meeting_id,member_id,question) VALUES(?,?,?) RETURNING id",Long.class,meetingId,member,req.question());
  return Map.of("id",id,"submitted",true);
 }
 @PatchMapping("/admin/meetings/{meetingId}/questions/{questionId}/answer") public Map<String,Object> answerQuestion(@RequestHeader(value="X-Admin-Key",required=false) String key,@PathVariable long meetingId,@PathVariable long questionId){
  requireAdmin(key);
  int updated=db.update("UPDATE meeting_question SET answered=TRUE WHERE id=? AND meeting_id=?",questionId,meetingId);
  if(updated==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Question not found.");
  return Map.of("answered",true,"questionId",questionId);
 }
 @PatchMapping("/admin/meetings/{meetingId}/polls/{pollId}/close") public Map<String,Object> closePoll(@RequestHeader(value="X-Admin-Key",required=false) String key,@PathVariable long meetingId,@PathVariable long pollId){
  requireAdmin(key);
  int updated=db.update("UPDATE meeting_poll SET open=FALSE WHERE id=? AND meeting_id=? AND open=TRUE",pollId,meetingId);
  if(updated==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Open poll not found.");
  return Map.of("closed",true,"pollId",pollId);
 }
 @GetMapping("/meetings/{meetingId}/questions") public List<Map<String,Object>> questions(@PathVariable long meetingId){
  return db.queryForList("SELECT q.id,q.question,q.created_at,q.answered,m.flat_number,m.member_name FROM meeting_question q JOIN society_member m ON m.id=q.member_id WHERE q.meeting_id=? ORDER BY q.created_at",meetingId);
 }
 @PostMapping("/meetings/{meetingId}/polls") public Map<String,Object> createPoll(@RequestHeader(value="X-Admin-Key",required=false) String key,@PathVariable long meetingId,@Valid @RequestBody PollRequest req){
  requireAdmin(key);
  Long poll=db.queryForObject("INSERT INTO meeting_poll(meeting_id,question) VALUES(?,?) RETURNING id",Long.class,meetingId,req.question());
  List<Map<String,Object>> createdOptions=new ArrayList<>();
  for(String option:req.options()){
   Long optionId=db.queryForObject("INSERT INTO poll_option(poll_id,option_text) VALUES(?,?) RETURNING id",Long.class,poll,option);
   createdOptions.add(Map.of("id",optionId,"text",option));
  }
  return Map.of("id",poll,"question",req.question(),"options",createdOptions);
 }
 @PostMapping("/meetings/{meetingId}/polls/{pollId}/vote") public Map<String,Object> vote(@PathVariable long meetingId,@PathVariable long pollId,@Valid @RequestBody VoteRequest req){
  Long member=memberId(meetingId,req.mygateId(),req.flatNumber());
  Integer open=db.queryForObject("SELECT COUNT(*) FROM meeting_poll WHERE id=? AND meeting_id=? AND open=TRUE",Integer.class,pollId,meetingId);
  if(open==null||open==0) throw new ResponseStatusException(HttpStatus.CONFLICT,"Poll is closed or not found.");
  try {
   int inserted=db.update("INSERT INTO poll_vote(poll_id,member_id,option_id) SELECT ?,?,id FROM poll_option WHERE id=? AND poll_id=?",pollId,member,req.optionId(),pollId);
   if(inserted!=1) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Selected option does not belong to this poll.");
  } catch(DuplicateKeyException ex){throw new ResponseStatusException(HttpStatus.CONFLICT,"You have already voted in this poll.");}
  return Map.of("voted",true);
 }
 @GetMapping("/meetings/{meetingId}/polls/{pollId}/results") public List<Map<String,Object>> results(@PathVariable long meetingId,@PathVariable long pollId){
  return db.queryForList("SELECT o.id,o.option_text,COUNT(v.id) AS votes FROM poll_option o LEFT JOIN poll_vote v ON v.option_id=o.id WHERE o.poll_id=? GROUP BY o.id,o.option_text ORDER BY o.id",pollId);
 }
 private Long memberId(long meetingId,String id,String flat){
  List<Long> rows=db.query("SELECT m.id FROM society_member m JOIN attendance a ON a.member_id=m.id AND a.meeting_id=? WHERE m.mygate_id=? AND m.flat_number=? AND (m.primary_owner=TRUE OR m.member_role='HOST') AND m.active=TRUE",(rs,n)->rs.getLong(1),meetingId,id.trim(),flat.trim());
  if(rows.isEmpty()) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Member must join this meeting with an eligible MyGate ID before submitting a question or voting.");
  return rows.get(0);
 }
 private void requireAdmin(String key){if(key==null||!key.equals(props.getAdminKey()))throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Admin key is missing or invalid.");}
 public record MeetingRequest(@NotBlank String title,String description,LocalDateTime scheduledAt){}
 public record JoinRequest(@NotBlank String mygateId,@NotBlank String flatNumber){}
 public record QuestionRequest(@NotBlank String mygateId,@NotBlank String flatNumber,@NotBlank String question){}
 public record PollRequest(@NotBlank String question,@NotEmpty List<String> options){}
 public record VoteRequest(@NotBlank String mygateId,@NotBlank String flatNumber,long optionId){}
}