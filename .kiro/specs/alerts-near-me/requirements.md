# Requirements: alerts near me

## Introduction

The alert that matters most needs no AI: a barrier or an out-of-service elevator recorded near where you are, with its distance. Location is opt-in, short-lived and never put in a notification.

## Requirements

### Requirement 1: Opt in to nearby alerts

**User story:** As a wheelchair user, I want to hear about barriers near me, so that I can change plans before I reach them.

#### Acceptance criteria

1. THE SYSTEM SHALL keep nearby alerts off until the user turns them on in Settings.
2. WHEN the user turns them on THE SYSTEM SHALL offer a radius of 100, 250 or 500 m, with 250 m as the default.
3. WHEN the user shares a location THE SYSTEM SHALL store it rounded to four decimal places (about 11 m) for 24 hours at most, then discard it.
4. WHEN the user turns alerts off THE SYSTEM SHALL delete the stored location at once.

### Requirement 2: Check near me now

**User story:** As a visitor, I want a one-off check without saving anything, so that I can see what's around me right now.

#### Acceptance criteria

1. WHEN the user presses *Check near me* THE SYSTEM SHALL read the location once and list open barriers and out-of-service features within the radius, each with its distance.
2. THE SYSTEM SHALL NOT store the location used for a one-off check.
3. IF location permission is denied THEN THE SYSTEM SHALL say so in plain words and explain how to allow it in the browser's site settings.
4. IF the device cannot give a location THEN THE SYSTEM SHALL point the user to place search on the route planner.

### Requirement 3: Notifications that carry nothing personal

**User story:** As a privacy-conscious user, I want alerts that don't reveal where I am, so that a lock screen gives nothing away.

#### Acceptance criteria

1. WHEN an alert is sent THE SYSTEM SHALL use generic text with no address, name or report text.
2. THE SYSTEM SHALL send each record to each person once.
3. WHERE Web Push is not configured THE SYSTEM SHALL still deliver the alert to the in-app inbox.

### Requirement 4: Saved routes

**User story:** As a commuter, I want my regular walk checked, so that I'm told when something on it breaks or gets fixed.

#### Acceptance criteria

1. WHEN a saved route is rechecked THE SYSTEM SHALL re-plan it and alert the owner if the result changes.
2. WHEN the owner opens a saved route THE SYSTEM SHALL show a trip brief of clear, caution or blocked with its reasons.
