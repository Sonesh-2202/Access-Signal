# Implementation plan: alerts near me

- [x] 1. Migrations `0003` (saved routes, push subscriptions, inbox) and `0004` (nearby settings)
  - _Requirements: 1.1, 4.1_
- [x] 2. Nearby settings API with radius choice and 24-hour location expiry
  - _Requirements: 1.1, 1.2, 1.3, 1.4_
- [x] 3. One-off *Check near me* that stores nothing
  - _Requirements: 2.1, 2.2_
- [x] 4. Nearby card and settings UI with permission states and plain-language location help
  - _Requirements: 2.3, 2.4_
- [x] 5. Inbox, dedupe per record and person, generic push text
  - _Requirements: 3.1, 3.2, 3.3_
- [x] 6. Scheduled recheck of saved routes and nearby people (`scripts/check_corridors.py`)
  - _Requirements: 4.1_
- [x] 7. Trip brief for saved routes
  - _Requirements: 4.2_
- [x] 8. Tests
  - Backend nearby and alerts suites with push mocked; Vitest for the card and settings
  - _Requirements: all_
