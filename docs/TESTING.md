# Tests

GitHub runs all of these for every pull request. The numbers are the test cases of the implementation
plan.

| Test case | What it checks                             | Where                                                          |
| --------- | ------------------------------------------ | -------------------------------------------------------------- |
| TC-01     | Register, confirm, log in                  | `supabase-auth.int-spec.ts`, `client.spec.ts`                  |
| TC-02     | Book a free slot                           | `booking.int-spec.ts`, `client.spec.ts`                        |
| TC-03     | Invalid input saves nothing                | `booking.int-spec.ts`                                          |
| TC-04     | Taken slot; 20 bookings at the same moment | `booking.int-spec.ts`, `client.spec.ts`                        |
| TC-05     | Booking rules and their exact limits       | `booking-rules.spec.ts`, `booking.int-spec.ts`                 |
| TC-06     | See and cancel own bookings only           | `booking.int-spec.ts`, `client.spec.ts`                        |
| TC-07     | Status changes by staff                    | `status-rules.spec.ts`, `staff.int-spec.ts`, `staff.spec.ts`   |
| TC-08     | Time slots                                 | `slot-generator.spec.ts`, `staff.int-spec.ts`, `staff.spec.ts` |
| TC-09     | Clinic information and services            | `content.int-spec.ts`, `staff.spec.ts`                         |
| TC-10     | News: only published items are visible     | `content.int-spec.ts`, `staff.spec.ts`                         |
| TC-11     | Contact form and its limit                 | `inquiry-limit.int-spec.ts`                                    |
| TC-12     | Answer a question                          | `content.int-spec.ts`, `staff.spec.ts`                         |
| TC-13     | Every endpoint with every role             | `access.int-spec.ts`                                           |
| TC-14     | Database, email or network down            | `failures.int-spec.ts`, `client.spec.ts`                       |
| TC-15     | Keyboard, accessibility, 360/768/1280 px   | `accessibility.spec.ts`                                        |

- `*.spec.ts` in `apps/api/src` are unit tests. The rule files must keep at least 90% coverage.
- `*.int-spec.ts` in `apps/api/test` use a real database. Each file gets its own empty one, so your
  local data is not touched. They refuse to run against a database that is not on your computer.
- `*.test.tsx` in `apps/web/src` test forms and page states.
- `*.spec.ts` in `apps/web/e2e` use Google Chrome with the built apps, and clean up after themselves.

Only the email service, the clock and network failures are faked.
