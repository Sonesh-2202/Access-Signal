# Requirements: community barrier reporting

## Introduction

People who rely on ramps, elevators, curb cuts and crossings report what is broken. Each report is checked against other reports, scored by rule, and turned into an issue that staff can act on. A cloud model may read the reporter's text and suggest a category. It never files, moves or closes anything.

## Glossary

- **Report**: one person's account of a barrier at a point, with optional photos and a voice note.
- **Issue**: the staff-side record created from a non-duplicate report.
- **Confidence**: a 0–100 score worked out from evidence, corroboration, recency and reporter track record.
- **Keyword rules**: the deterministic classifier used when no model answers.

## Requirements

### Requirement 1: File a report

**User story:** As a wheelchair user, I want to report a blocked ramp in under a minute, so that others can avoid it and the city can fix it.

#### Acceptance criteria

1. WHEN a signed-in user opens the report form THE SYSTEM SHALL offer address search and *Use my location* above the map, so that the pin can be placed without a pointer.
2. WHEN the user writes a description THE SYSTEM SHALL ask what is blocking access, who it affects, and the exact spot if the pin cannot show it.
3. WHEN the user attaches up to four photos THE SYSTEM SHALL check each file's magic bytes and strip EXIF and GPS data before storing it.
4. IF the user is not signed in THEN THE SYSTEM SHALL send them to sign in and return them to the form afterwards.
5. WHEN a report is submitted THE SYSTEM SHALL store it with its category, subcategory, severity and location, and create an issue unless it is a duplicate.

### Requirement 2: Suggest a category

The reporter writes one sentence and continues. No questions are asked.

**User story:** As a reporter, I want a suggested category, so that I don't have to learn the city's taxonomy.

#### Acceptance criteria

1. WHEN the category step opens THE SYSTEM SHALL send the written description to the Nebius Flash model once and accept the answer only if it matches the JSON schema and the taxonomy. The reporter can press *Check again*.
2. IF the Nebius tier is unavailable, over quota or returns invalid output THEN THE SYSTEM SHALL answer with keyword rules and show *Keyword rules, AI offline* with the reason.
3. THE SYSTEM SHALL label every suggestion with its source and model name.
4. THE SYSTEM SHALL NOT file or change a report from model output; the reporter accepts or edits the suggestion.
5. WHEN the description has no written text THE SYSTEM SHALL NOT call a model, and SHALL ask for one sentence. Photos are not read by the text model.
6. WHERE a suggestion is shown THE SYSTEM SHALL pre-fill the category, and the reporter may change it.

### Requirement 3: Detect duplicates

**User story:** As a reporter, I want to know if someone already reported this, so that I can confirm it instead of filing it twice.

#### Acceptance criteria

1. WHEN a draft reaches the review step THE SYSTEM SHALL list open reports within 50 m and 30 days with a matching category, scored by distance, time and text similarity.
2. WHEN the user confirms an existing report THE SYSTEM SHALL record a corroboration instead of a new issue.

### Requirement 4: Score confidence

**User story:** As a member of staff, I want to know how sure we are about a report, so that I fix real barriers first.

#### Acceptance criteria

1. THE SYSTEM SHALL compute confidence from evidence, corroboration, recency and reporter credibility, with no model involved.
2. WHEN a report is shown THE SYSTEM SHALL show the confidence and the contribution of each factor.

### Requirement 5: Work issues through to repair

**User story:** As an infrastructure manager, I want a queue ordered by priority, so that I can work from the top.

#### Acceptance criteria

1. WHEN a staff user opens the dashboard THE SYSTEM SHALL list unresolved issues ordered by priority, then confidence, with filters for status, priority, category and assignee.
2. WHEN staff change an issue's status THE SYSTEM SHALL allow only valid transitions and write each change to the audit trail with the person who made it.
3. IF a community account opens a staff page THEN THE SYSTEM SHALL refuse access and say the area is for staff.
4. WHEN an issue is untouched for seven days THE SYSTEM SHALL draft a follow-up message that staff must approve before it is logged or sent.
