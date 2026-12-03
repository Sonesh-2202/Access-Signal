# Requirements: submission readiness

## Introduction

The last stage before the Kiroween submission: one judge sign-in instead of shared demo accounts, a faster first load, a single AI provider, a more detailed hero scene, and text that renders correctly.

## Requirements

### Requirement 1: One judge account

**User story:** As a judge, I want one sign-in that shows everything, so that I don't have to switch accounts to see the staff side.

#### Acceptance criteria

1. WHEN the API starts THE SYSTEM SHALL create `judge1@example.com` with the admin role if it does not exist, and leave it alone if it does.
2. THE SYSTEM SHALL allow the email and password to be overridden with `JUDGE_EMAIL` and `JUDGE_PASSWORD`.
3. WHEN the API starts THE SYSTEM SHALL make the seeded sample people unable to sign in, while keeping them as authors of the sample reports.
4. WHEN a visitor opens the sign-in page THE SYSTEM SHALL show the judge credentials and a button that fills them in.
5. IF the database is not ready at startup THEN THE SYSTEM SHALL log a warning and keep starting.

### Requirement 2: Faster first load

**User story:** As a visitor on a phone, I want the home page to load quickly, so that I'm not waiting on code for pages I haven't opened.

#### Acceptance criteria

1. THE SYSTEM SHALL NOT preload the three.js bundle on pages that have no 3D view.
2. THE SYSTEM SHALL load the offline dataset only when the API is unreachable or asleep.
3. THE SYSTEM SHALL keep the initial JavaScript under 150 kB gzip.
4. WHEN a visitor opens the reports list THE SYSTEM SHALL show the last first page for those filters at once and refresh it in the background.
5. THE SYSTEM SHALL answer one page of the reports list with one database statement.

### Requirement 3: One cloud AI provider

**User story:** As the maintainer, I want one provider in code and docs, so that configuration matches what the demo runs.

#### Acceptance criteria

1. THE SYSTEM SHALL use Nebius Token Factory as the only cloud tier, with `MiniMaxAI/MiniMax-M3.1-Flash` as the default model.
2. IF `AI_CLOUD_ORDER` names any other provider THEN THE SYSTEM SHALL refuse to start with a validation error.
3. THE SYSTEM SHALL keep keyword rules as the fallback when Nebius does not answer.

### Requirement 4: Text renders correctly

**User story:** As a reporter, I want the form's help text to read normally, so that I understand what to write.

#### Acceptance criteria

1. THE SYSTEM SHALL show apostrophes, quotes and separators as typed, with no double-encoded characters, in every page.
2. WHEN the main pages load in a browser THE SYSTEM SHALL log no console errors.

### Requirement 5: A hero scene with real street detail

**User story:** As a first-time visitor, I want the illustration to look like a real Manhattan corner, so that the route comparison feels concrete.

#### Acceptance criteria

1. THE SYSTEM SHALL draw floor lines, window bays, shopfronts, setbacks, water tanks, rooftop plant, street trees, street lights, parked cars and stop bars in the existing muted palette.
2. THE SYSTEM SHALL keep the routes, barrier markers and labels unobstructed by the added detail.
3. WHEN the canvas is narrower than 480 px THE SYSTEM SHALL keep every label inside the canvas.
4. THE SYSTEM SHALL keep the scene decorative (`aria-hidden`) with the same facts available as text.
