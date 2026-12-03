# Requirements: accessible routing

## Introduction

Routes run on the real OpenStreetMap pedestrian network for Manhattan (24,527 edges) and treat every open barrier report as a live cost. Routing is deterministic. A model may read one sentence of a trip request and explain the result, but it never supplies coordinates or chooses the path.

## Requirements

### Requirement 1: Plan a route for a travel profile

**User story:** As a wheelchair user, I want a route that avoids steps and reported barriers, so that I don't arrive at a dead end.

#### Acceptance criteria

1. WHEN the user picks a start, a destination and one of seven profiles (wheelchair, power wheelchair, reduced effort, low vision, mobility aid, stroller or luggage, walking) THE SYSTEM SHALL return the cheapest path for that profile using A*.
2. WHILE a barrier report is open on a segment THE SYSTEM SHALL treat that segment as blocked or penalised for the profiles it affects.
3. WHEN the step-free route differs from the shortest walking route THE SYSTEM SHALL say how many reported barriers it avoids and the extra distance.
4. WHERE *Avoid segments with missing data* is on THE SYSTEM SHALL prefer segments whose surface and kerb height are known.
5. THE SYSTEM SHALL give written directions beside the map, so that the route does not depend on seeing it.

### Requirement 2: Prefer reliable routes

**User story:** As a power wheelchair user, I want to stay away from streets that keep breaking, so that I'm not caught out on the way.

#### Acceptance criteria

1. WHERE *Prefer reliable routes* is on THE SYSTEM SHALL add a non-negative risk penalty from hotspots, open reports, confidence and time of day.
2. THE SYSTEM SHALL keep every segment's cost at or above its length, so that risk can only lengthen a route.
3. WHEN a reliable route is shown THE SYSTEM SHALL show the breakdown of the risk it avoided.

### Requirement 3: Describe a trip in words

**User story:** As someone who finds maps hard, I want to type or say where I'm going, so that I get a route without placing pins.

#### Acceptance criteria

1. WHEN the user describes a trip THE SYSTEM SHALL ask the model for a schema-checked intent and resolve place names against the places table only.
2. IF a place name is unknown or ambiguous THEN THE SYSTEM SHALL refuse and ask the user to pick on the map.
3. THE SYSTEM SHALL run the deterministic router and cite the route it computed in the explanation.
4. IF no model is available THEN THE SYSTEM SHALL say so and leave the planner form working.
5. THE SYSTEM SHALL NOT write to the database while describing a route.

### Requirement 4: Voice guidance

**User story:** As a low-vision walker, I want spoken turn-by-turn directions, so that I can keep my eyes on the path.

#### Acceptance criteria

1. WHEN the user starts guidance THE SYSTEM SHALL speak each step, warn before turns and barriers, and re-plan when the user goes off route.
2. WHEN the user stops guidance THE SYSTEM SHALL stop speaking and stop reading location.
