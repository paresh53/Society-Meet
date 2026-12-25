# SocietyMeet test data

`members-test.csv` is a synthetic test fixture only. It contains no real resident information.

- MyGate ID `000`: active primary-owner test member. Use with flat `R1-TEST-000`.
- MyGate ID `111`: active host test account. Use with flat `R1-HOST`.

Upload this CSV after exporting it as an Excel workbook with a sheet named `Members`, or use the matching workbook created for testing. Keep these test IDs out of production member data. MyGate ID by itself is not secure authentication; production needs a second verification factor or a signed invite.
