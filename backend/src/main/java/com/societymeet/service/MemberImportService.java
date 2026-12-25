package com.societymeet.service;
import java.io.InputStream;
import java.util.*;
import org.apache.poi.ss.usermodel.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.beans.factory.annotation.Value;
@Service
public class MemberImportService {
 private final JdbcTemplate jdbc;
 @Value("${societymeet.members.excel.sheet-name:Members}") String sheetName;
 @Value("${societymeet.members.excel.columns.mygate-id:MyGateID}") String mygateHeader;
 @Value("${societymeet.members.excel.columns.flat-number:FlatNumber}") String flatHeader;
 @Value("${societymeet.members.excel.columns.member-name:MemberName}") String nameHeader;
 @Value("${societymeet.members.excel.columns.primary-owner:IsPrimaryOwner}") String ownerHeader;
 @Value("${societymeet.members.excel.columns.active:IsActive}") String activeHeader;
 @Value("${societymeet.members.excel.columns.role:Role}") String roleHeader;
 public MemberImportService(JdbcTemplate jdbc){this.jdbc=jdbc;}
 @Transactional
 public Map<String,Object> importFile(MultipartFile file) throws Exception {
  if(file.isEmpty()) throw new IllegalArgumentException("Please select an Excel file.");
  try(InputStream in=file.getInputStream(); Workbook wb=WorkbookFactory.create(in)){
   Sheet sheet=wb.getSheet(sheetName);
   if(sheet==null) throw new IllegalArgumentException("Sheet not found: "+sheetName);
   DataFormatter fmt=new DataFormatter(); Row header=sheet.getRow(0);
   if(header==null) throw new IllegalArgumentException("Header row is missing.");
   Map<String,Integer> indexes=new HashMap<>();
   for(Cell c:header) indexes.put(fmt.formatCellValue(c).trim(),c.getColumnIndex());
   List<String> required=List.of(mygateHeader,flatHeader,nameHeader,ownerHeader,activeHeader,roleHeader);
   for(String h:required) if(!indexes.containsKey(h)) throw new IllegalArgumentException("Missing Excel column: "+h);
   int imported=0,rejected=0; List<String> errors=new ArrayList<>();
   Set<String> ids=new HashSet<>(),primaryFlats=new HashSet<>();
   for(int n=1;n<=sheet.getLastRowNum();n++){
    Row row=sheet.getRow(n); if(row==null) continue;
    String id=value(row,indexes.get(mygateHeader),fmt),flat=value(row,indexes.get(flatHeader),fmt),name=value(row,indexes.get(nameHeader),fmt);
    boolean owner=Boolean.parseBoolean(value(row,indexes.get(ownerHeader),fmt));
    boolean active=Boolean.parseBoolean(value(row,indexes.get(activeHeader),fmt));
    String role=value(row,indexes.get(roleHeader),fmt).toUpperCase(Locale.ROOT);
    if(role.isBlank()) role="MEMBER";
    if(id.isBlank()||flat.isBlank()){rejected++;errors.add("Row "+(n+1)+": MyGateID and FlatNumber are required.");continue;}
    if(!ids.add(id)){rejected++;errors.add("Row "+(n+1)+": duplicate MyGateID "+id);continue;}
    if(!Set.of("MEMBER","HOST").contains(role)){rejected++;errors.add("Row "+(n+1)+": Role must be MEMBER or HOST.");continue;}
    if(role.equals("HOST")&&owner){rejected++;errors.add("Row "+(n+1)+": HOST cannot be primary owner.");continue;}
    if(owner&&!primaryFlats.add(flat)){rejected++;errors.add("Row "+(n+1)+": multiple primary owners for "+flat);continue;}
    jdbc.update("INSERT INTO society_member(mygate_id,flat_number,member_name,primary_owner,active,member_role) VALUES(?,?,?,?,?,?) ON CONFLICT(mygate_id) DO UPDATE SET flat_number=EXCLUDED.flat_number,member_name=EXCLUDED.member_name,primary_owner=EXCLUDED.primary_owner,active=EXCLUDED.active,member_role=EXCLUDED.member_role,imported_at=CURRENT_TIMESTAMP",id,flat,name,owner,active,role);
    imported++;
   }
   return Map.of("imported",imported,"rejected",rejected,"errors",errors);
  }
 }
 private String value(Row row,int idx,DataFormatter fmt){Cell c=row.getCell(idx);return c==null?"":fmt.formatCellValue(c).trim();}
}