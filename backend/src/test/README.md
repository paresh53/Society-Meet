# Backend test plan

Import the synthetic member fixture, create a meeting, then verify:

1. `000` + `R1-TEST-000` is accepted as a primary owner.
2. `111` + `R1-HOST` is accepted with role `HOST`.
3. A second join attempt from `R1-TEST-000` is rejected with HTTP 409.
4. An unknown ID, inactive row, or non-primary member is rejected with HTTP 403.

Automated integration tests against PostgreSQL are still to be added; do not treat this checklist as a passing test report.
