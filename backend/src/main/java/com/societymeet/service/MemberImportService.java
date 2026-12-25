package com.societymeet.service;

import java.io.InputStream;
import java.util.*;
import org.apache.poi.ss.usermodel.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class MemberImportService {
    private final JdbcTemplate jdbc;
    @Value("${societymeet.members.excel.sheet-name:Members}") private String sheetName;
    @Value("${societymeet.members.excel.header-row:1}") private int headerRowNumber;
    @Value("${societymeet.members.excel.columns.mygate-id:MyGateID}") private String mygateHeader;
    @Value("${societymeet.members.excel.columns.flat-number:FlatNumber}") private String flatHeader;
    @Value("${societymeet.members.excel.columns.member-name:MemberName}") private String nameHeader;
    @Value("${societymeet.members.excel.columns.primary-owner:IsPrimaryOwner}") private String ownerHeader;
    @Value("${societymeet.members.excel.columns.active:IsActive}") private String activeHeader;
    @Value("${societymeet.members.excel.columns.role:Role}") private String roleHeader;

    public MemberImportService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional
    public Map<String, Object> importFile(MultipartFile file) throws Exception {
        if (file.isEmpty()) throw new IllegalArgumentException("Please select an Excel file.");
        try (InputStream in = file.getInputStream(); Workbook workbook = WorkbookFactory.create(in)) {
            Sheet sheet = workbook.getSheet(sheetName);
            if (sheet == null) throw new IllegalArgumentException("Sheet not found: " + sheetName);
            DataFormatter formatter = new DataFormatter();
            int headerIndex = Math.max(0, headerRowNumber - 1);
            Row header = sheet.getRow(headerIndex);
            if (header == null) throw new IllegalArgumentException("Header row is missing.");
            Map<String, Integer> indexes = new HashMap<>();
            for (Cell cell : header) indexes.put(formatter.formatCellValue(cell).trim(), cell.getColumnIndex());
            List<String> required = List.of(mygateHeader, flatHeader, nameHeader, ownerHeader, activeHeader, roleHeader);
            for (String column : required) if (!indexes.containsKey(column))
                throw new IllegalArgumentException("Missing Excel column: " + column);

            List<MemberRow> validRows = new ArrayList<>();
            List<String> errors = new ArrayList<>();
            Set<String> ids = new HashSet<>(), primaryFlats = new HashSet<>();
            for (int n = headerIndex + 1; n <= sheet.getLastRowNum(); n++) {
                Row row = sheet.getRow(n);
                if (row == null) continue;
                String id = value(row, indexes.get(mygateHeader), formatter);
                String flat = value(row, indexes.get(flatHeader), formatter);
                String name = value(row, indexes.get(nameHeader), formatter);
                if (id.isBlank() && flat.isBlank() && name.isBlank()) continue;
                try {
                    if (id.isBlank() || flat.isBlank()) throw new IllegalArgumentException("MyGateID and FlatNumber are required.");
                    if (!ids.add(id)) throw new IllegalArgumentException("Duplicate MyGateID: " + id);
                    boolean owner = parseBoolean(value(row, indexes.get(ownerHeader), formatter), ownerHeader);
                    boolean active = parseBoolean(value(row, indexes.get(activeHeader), formatter), activeHeader);
                    String role = value(row, indexes.get(roleHeader), formatter).toUpperCase(Locale.ROOT);
                    if (role.isBlank()) role = "MEMBER";
                    if (!Set.of("MEMBER", "HOST").contains(role)) throw new IllegalArgumentException("Role must be MEMBER or HOST.");
                    if (role.equals("HOST") && owner) throw new IllegalArgumentException("HOST cannot be marked as primary owner.");
                    if (owner && !primaryFlats.add(flat)) throw new IllegalArgumentException("Multiple primary owners for flat " + flat);
                    validRows.add(new MemberRow(id, flat, name, owner, active, role));
                } catch (IllegalArgumentException ex) {
                    errors.add("Row " + (n + 1) + ": " + ex.getMessage());
                }
            }
            if (!errors.isEmpty()) throw new IllegalArgumentException(String.join(" ", errors));
            if (validRows.isEmpty()) throw new IllegalArgumentException("No member rows found in the selected sheet.");

            // The uploaded workbook is the master: members omitted from it become inactive.
            jdbc.update("UPDATE society_member SET active=FALSE");
            for (MemberRow member : validRows) {
                jdbc.update("""
                    INSERT INTO society_member(mygate_id,flat_number,member_name,primary_owner,active,member_role)
                    VALUES(?,?,?,?,?,?)
                    ON CONFLICT(mygate_id) DO UPDATE SET
                    flat_number=EXCLUDED.flat_number, member_name=EXCLUDED.member_name,
                    primary_owner=EXCLUDED.primary_owner, active=EXCLUDED.active,
                    member_role=EXCLUDED.member_role, imported_at=CURRENT_TIMESTAMP
                    """, member.id(), member.flat(), member.name(), member.owner(), member.active(), member.role());
            }
            return Map.of("imported", validRows.size(), "rejected", 0, "deactivatedMissingMembers", true,
                    "message", "Master workbook synchronized successfully.");
        }
    }

    private boolean parseBoolean(String raw, String column) {
        return switch (raw.trim().toLowerCase(Locale.ROOT)) {
            case "true", "yes", "y", "1", "1.0" -> true;
            case "false", "no", "n", "0", "0.0" -> false;
            default -> throw new IllegalArgumentException(column + " must be Yes/No, True/False, or 1/0.");
        };
    }

    private String value(Row row, int index, DataFormatter formatter) {
        Cell cell = row.getCell(index);
        return cell == null ? "" : formatter.formatCellValue(cell).trim();
    }

    private record MemberRow(String id, String flat, String name, boolean owner, boolean active, String role) {}
}