# Paths Games V1 - Step 17: Story Admin CRUD Endpoints

This document defines the **admin CRUD endpoints** for managing all story-related entities. These endpoints complement the existing bulk import system (Step 14) by providing granular create, read, update, and delete operations for individual entities within a story.

## 1. Overview

Step 17 introduces a **generic CRUD controller** pattern that handles all 21+ story entity types through a unified REST API. All endpoints require ADMIN role authentication.

### Architecture

```
┌─────────────────────────────────────────────────┐
│               adapter-admin                      │
│  StoryCrudAdminController                        │
│  (generic CRUD for all entity types)             │
│  /api/admin/stories/{uuidStory}/{entityType}     │
└──────────────────┬──────────────────────────────┘
                   │ uses
                   ▼
┌─────────────────────────────────────────────────┐
│                    core                          │
│  StoryCrudPort (inbound port interface)          │
│  StoryCrudService (domain service impl)          │
│  StoryReadPort / StoryPersistencePort (outbound) │
└─────────────────────────────────────────────────┘
```

## 2. Endpoint APIs

All endpoints are secured under `/api/admin/` path prefix (requires ADMIN JWT).

### 2.1 Story-Level Endpoints

| Method | Path | Status | Description |
|--------|------|--------|-------------|
| POST | `/api/admin/stories` | 201/400 | Create a new story |
| GET | `/api/admin/stories/{uuid}` | 200/404 | Get single story metadata (for editor) |
| PUT | `/api/admin/stories/{uuidStory}` | 200/404/400 | Update story metadata |
| GET | `/api/admin/stories` | 200 | List all stories (existing) |
| DELETE | `/api/admin/stories/{uuid}` | 200/404 | Delete story (existing) |
| POST | `/api/admin/cache/flush` | 200 | **AWS-only, v0.37.5** — bump the global story-cache stamp; see §6.9 |

> **Later change (1.7.0):** `GET /api/admin/stories` now answers the cursor envelope `{items, nextCursor, limit}` (page size 50, max 200), no longer the full list — see [V1 Step 12](../documentation_v1/Step12_PaginationAndMultiDeviceContinuity.md).

### 2.2 Sub-Entity CRUD Pattern

All sub-entity endpoints follow this pattern:

| Method | Path | Status | Description |
|--------|------|--------|-------------|
| GET | `/api/admin/stories/{uuidStory}/{entityType}` | 200/404 | List all entities of type |
| GET | `/api/admin/stories/{uuidStory}/{entityType}/{entityUuid}` | 200/404 | Get single entity |
| POST | `/api/admin/stories/{uuidStory}/{entityType}` | 201/404/400 | Create new entity |
| PUT | `/api/admin/stories/{uuidStory}/{entityType}/{entityUuid}` | 200/404/400 | Update entity |
| DELETE | `/api/admin/stories/{uuidStory}/{entityType}/{entityUuid}` | 200/404 | Delete entity |

### 2.3 Entity Type Routes

| Entity Type | Route Segment | Table |
|-------------|---------------|-------|
| Difficulties | `difficulties` | `list_stories_difficulty` |
| Locations | `locations` | `list_locations` |
| Location Neighbors | `location-neighbors` | `list_locations_neighbors` |
| Keys | `keys` | `list_keys` |
| Events | `events` | `list_events` |
| Event Effects | `event-effects` | `list_events_effects` |
| Choices | `choices` | `list_choices` |
| Choice Conditions | `choice-conditions` | `list_choices_conditions` |
| Choice Effects | `choice-effects` | `list_choices_effects` |
| Items | `items` | `list_items` |
| Item Effects | `item-effects` | `list_items_effects` |
| Weather Rules | `weather-rules` | `list_weather_rules` |
| Global Random Events | `global-random-events` | `list_global_random_events` |
| Character Templates | `character-templates` | `list_character_templates` |
| Classes | `classes` | `list_classes` |
| Class Bonuses | `class-bonuses` | `list_classes_bonus` |
| Traits | `traits` | `list_traits` |
| Texts | `texts` | `list_texts` |
| Cards | `cards` | `list_cards` |
| Creators | `creators` | `list_creator` |
| Missions | `missions` | `list_missions` |
| Mission Steps | `mission-steps` | `list_missions_steps` |

## 3. DTOs

### 3.1 Request Body (Generic Map)

All CRUD endpoints accept a generic `Map<String, Object>` JSON body. Field names match the entity's camelCase Java property names.

Example: Create a location
```json
{
  "idTextName": 101,
  "idTextDescription": 102,
  "isSafe": 1,
  "costEnergyEnter": 2,
  "counterTime": null,
  "maxCharacters": 100
}
```

### 3.2 Response Body

Responses return the entity as a flat JSON map including base fields:

```json
{
  "uuid": "generated-uuid-v4",
  "idStory": 1,
  "idCard": null,
  "idTextName": 101,
  "idTextDescription": 102,
  "tsInsert": "2026-04-24T13:00:00Z",
  "tsUpdate": "2026-04-24T13:00:00Z",
  "isSafe": 1,
  "costEnergyEnter": 2
}
```

### 3.3 Error Response

```json
{
  "error": "STORY_NOT_FOUND | ENTITY_NOT_FOUND | EMPTY_IMPORT_DATA",
  "message": "Human-readable description"
}
```

## 4. Roles

| Role | Access |
|------|--------|
| ADMIN | Full CRUD on all story entities |
| PLAYER | No access (403 via JwtAuthenticationFilter) |
| GUEST | No access (401/403) |

Role enforcement is handled by the existing `JwtAuthenticationFilter` which checks the `/api/admin/` path prefix and validates the JWT token's role claim. From [Step 20a](./Step20_AdminEndpoint.md) onward, all `/api/admin/**` endpoints are additionally isolated onto a **dedicated network boundary** (port 8044 for Java/Python; a separate HTTP API with an IP-allow-list authorizer for AWS), so the JWT role check is a second layer of defense rather than the only gate.

## 5. Database Tables

All 23 story-related tables (see Step 09 data model) now support individual CRUD operations via the admin API. Each repository was extended with:

- `findByIdStoryAndUuid(Long idStory, String uuid)` — single entity lookup
- `deleteByUuid(String uuid)` — entity deletion by UUID

## 6. Business Logic

### 6.1 Story Resolution
All sub-entity operations first resolve the story UUID to an internal ID via `StoryReadPort.findStoryByUuid()`. If the story is not found, the endpoint returns 404.

### 6.2 UUID Generation
New entities get a UUID v4 automatically generated by `BaseStoryEntity.baseOnCreate()` JPA lifecycle callback.

### 6.3 Timestamps
- `ts_insert` — set once on entity creation by `@PrePersist`
- `ts_update` — refreshed on every update by `@PreUpdate`

### 6.4 Cascading
Entity deletions are scoped — deleting a single entity does NOT cascade to child entities. Use the existing `DELETE /api/admin/stories/{uuid}` to cascade-delete an entire story with all sub-entities.

### 6.5 Composite Primary Keys & Explicit IDs (Standardized)

For all backends (Java, Python), the system now enforces **composite primary keys** `(id, id_story)` for all sub-entities.

- **Explicit IDs**: If the payload contains an `id` (or `id_story`, `idStory`), the backend uses that value.
- **Duplicate Protection**: If an explicit ID is provided that already exists in the same table, the request returns `400 INVALID_IMPORT_DATA` with message `story/<table> id=<yy> already present`.
- **Auto-generation**: If ID is omitted, the backend generates the next ID using either auto-increment (PostgreSQL/MySQL) or scoped generation (SQLite).
- **Sequence Sync**: For PostgreSQL, sequences are synchronized after manual ID insertions to prevent future auto-increment collisions.

### 6.6 Database Compatibility

1. **PostgreSQL**: Manual insertions of IDs during import/CRUD are followed by `SELECT setval(sequence_name, MAX(id))` to ensure the serial generator stays in sync.
2. **SQLite**: Scoped ID generation is used to mimic auto-increment behavior within the `id_story` scope.

### 6.7 AWS Bugfix — Duplicate ID on Sub-Entity Creation After Delete (v0.26.1)

**Affected backend:** AWS serverless only (DynamoDB). Java and Python are NOT affected.

**File:** `code/backend/aws/lambda/story/handler.py`, function `create_entity`
(`POST /api/admin/stories/{uuid}/{entityType}`).

**Root cause:** The next sub-entity ID was computed as `len(item[field]) + 1` (list
length + 1). When a sub-entity in the middle of the list is deleted, the list shrinks
but the higher IDs already assigned to other items remain in place. The next insertion
then generates an ID that collides with an existing entry.

Example: a story has cards with IDs `[1, 2, 3, 4, 5]`. After deleting card `id=2`
the embedded list becomes `[1, 3, 4, 5]` (length 4). The next `create_entity` call
computes `id = 4 + 1 = 5`, which duplicates the existing card with `id=5`.

**Fix:** The ID is now computed as `max(existing_ids, default=0) + 1`, which is always
strictly greater than every existing ID regardless of deletions. For `cards`, `idCard`
is set equal to the new `id` in the same step. This behaviour mirrors the `_assign_ids`
helper already used by the AWS import path, and matches the SQL-based implementations
of the other backends (`COALESCE(MAX(id), 0) + 1 WHERE id_story = ...` in both Java's
`StoryPersistenceAdapter.java` and Python's `story_persistence_adapter.py`).

**Scope:** Affects all sub-entity types managed by `create_entity` (cards, locations,
difficulties, classes, traits, events, items, etc.).

**Why Java and Python are NOT affected:** Both use a SQL query
(`COALESCE(MAX(id), 0) + 1` scoped to `id_story`) that always considers the real
maximum in the database, so mid-list deletions have no effect on the next generated ID.

**Important notes:**
- The fix prevents **new** ID collisions from this point forward. It does **not** repair
  already-duplicated data that may exist in DynamoDB before the fix was deployed. Such
  entries must be corrected manually.
- A **Lambda redeploy** is required for the fix to become active in AWS environments.

**Regression test:** `test_create_entity_id_is_max_plus_one_not_len_plus_one` added to
`code/backend/aws/tests/test_story_handler.py`. Scenario: list with IDs `[1, 3, 5]`
(gap at 2 and 4) → new entity must receive `id=6`, not `id=4` (which would collide).
AWS unit suite: **365 passed, 0 failed** after the fix.

### 6.8 Final Validation Snapshot
Current validation status after applying Step 17 compatibility fixes:

- `mvn -pl core test -DskipITs` → **605 passed, 0 failed**.
- `./run_robot_with_local_java_postgres.sh` → **181 passed, 0 failed**.
- `./run_robot_with_local_java.sh` → **181 passed, 0 failed**.
- Step 17 admin CRUD suite inside Robot run → **29 passed, 0 failed**.

Operational outcome:
- SQLite create flows no longer fail on missing scoped numeric IDs.
- PostgreSQL create/update flows no longer fail on duplicate `id_story` insert bindings.

### 6.9 AWS Story Cache and `POST /api/admin/cache/flush` (v0.37.5)

**AWS-only** — Java/Python have no story cache and do not expose this route (404). Full
writeup in [code/backend/aws/README.md](../../code/backend/aws/README.md).

A warm Lambda container now serves a STORY item from memory for `STORY_CACHE_TTL_SECONDS`
(template parameter, default 3600s, `0` = off) instead of re-reading it on every request. The
story item itself is gzipped into one `_gz` binary attribute (tutorial story: 334 KB → 75 KB),
cutting a cold read to ~10 RRU. Admin story GETs (`get_admin_story`, `validate_story`,
`list_entities`, `get_entity`, import existence check) use eventually consistent reads.
Every admin write in this document (import, create/update/delete on §2.1
and §2.2, seed) bumps that story's cache stamp on `SYSTEM#cache/METADATA`; each handler reads
the stamp once per invocation, so the very next request sees the edit. New endpoint,
IP-authorizer + ADMIN role protected:

```
POST /api/admin/cache/flush
→ 200 { "status": "FLUSHED", "globalVersion": <ms> }
```

Bumps the **global** stamp, forcing every warm container to refetch every story on its next
request — use it after a bulk/manual DynamoDB edit that bypassed the admin API. OpenAPI:
`code/backend/java/adapter-rest/src/main/resources/openapi/v0.37.5-admin-cache-api.yaml`.

Story listing also gets a precomputed `summary` map (`meta`/`langs`, one attribute) read via
the `GSI2` index (`GSI2_PK=STORY_LIST`, `INCLUDE` projection) instead of `raw_texts`/`raw_cards` — see
[Step15_StoryContentAPIs.md](./Step15_StoryContentAPIs.md) and
[Step19 §2.2](./Step19_SinglePlayerMatchCreation.md).

## 7. Frontend Implementation

### 7.1 Admin Panel (`react-admin`)
The admin frontend provides a full management interface for Step 17 features:
- **Story Editor**: A tabbed interface to edit metadata and manage all sub-entities.
- **Generic Entity Table**: A reusable component (`EntityTable.jsx`) that handles listing, searching, and column rendering for all entity types. Columns of type `idTextName`, `idTextDescription`, and `idTextTitle` display `—` when the referenced text ID is null/empty (instead of `#null`).
- **Text Resolution**: Automatic lookup of `short_text` for `idTextName`, `idTextDescription`, and `idTextTitle` columns by fetching the story's text collection.
- **Generic Entity Form**: A dynamic form (`EntityForm.jsx`) to create or update any story sub-entity.

#### Loc Neighbors — "Card Back" column (v0.28.2)

The **Loc Neighbors** tab in the Story Editor displays a dedicated **Card Back** column in `EntityTable.jsx`. This column is always visible (outside the generic 3-column display cap) and appears only for neighbor entities, detected by the presence of the `idCardBack` key in the entity data.

Column rendering logic:

| Condition | Rendered element |
|-----------|-----------------|
| `idCardBack` is set | Button `#<id>` — opens that card in the card edit modal |
| `idCardBack` empty, `idCard` present | `fa-clone` icon button — triggers the "duplicate card back" flow |
| Both absent | Dash (`—`) |

**Duplicate card back flow** (`handleDuplicateCardBack` in `StoryEditorPage.jsx`):

1. Locate the source card referenced by `neighbor.idCard` in the cards catalogue.
2. Create two new text entries (IDs above the current maximum): one for the title, one for the description. All language values are copied from the source texts, with " BIS" appended to `shortText`/`longText`.
3. Create a new card copying all fields of the source card, replacing `idTextTitle` and `idTextDescription` with the two new " BIS" text IDs. The new card receives a new `idCard`.
4. Patch the neighbor with `idCardBack` = new card ID (partial update via the existing entity CRUD endpoint).
5. Reload texts, cards and the neighbor list.

The `idCardBack` field is **not** rendered as a plain column in `storiesEntities.jsx` for neighbors — the dedicated "Card Back" column above supersedes it. No backend change was required; `idCardBack` was already supported end-to-end across Java, Python and AWS backends.

Files changed (react-admin only):

| File | Change |
|------|--------|
| `src/components/common/story/EntityTable.jsx` | "Card Back" column + `onDuplicateCardBack` prop |
| `src/pages/story/StoryEditorPage.jsx` | `handleDuplicateCardBack` handler + wiring |
| `src/constants/story/storiesEntities.jsx` | Removed plain `idCardBack` column for neighbors |
| `src/tests/components/EntityTable.test.jsx` | +4 tests |
| `src/tests/pages/StoryEditorPage.test.jsx` | +6 tests (418 total pass) |

#### Text length cap (v0.35.8)

`list_texts.short_text` was widened to `VARCHAR(2000)` (see [Step09](./Step09_DesignCoreDataModel.md) and [Step14](./Step14_StoriesImportSystem.md)), and the admin editors now cap input at the same 2000 characters everywhere a short text is authored, so a value the form accepts always fits the column:

- New `src/constants/story/textLimits.js` — `TEXT_MAX_LENGTH = 2000` and `textLengthLabel`.
- New `src/components/common/story/TextLengthHint.jsx` — a live character counter that turns gold at 90% of the limit.
- Applied to `EntityForm.jsx` (honours a per-field `field.maxLength`), the `texts` entity fields in `storiesEntities.jsx`, the four textareas of `FastTextCreatorModal`, and the one-line generator of `FastTextSelectorModal`.
- Same version, the export test now also pins that falsy item flags (`isConsumabile: 0/false`, `flagShowEffects: 0/false`) are written to the exported JSON rather than dropped.

### 7.2 Game Client (`react-game`)
- **Story Catalog**: A public interface that lists available stories with medieval-themed styling (Cinzel/Crimson Text fonts).
- **Architecture**: Initialized with Vite, Tailwind CSS, and a public `storyApi.js` for story consumption.

## 7. Test Cases

### 7.1 Controller Tests (`StoryCrudAdminControllerTest`)

| Test | Method | Expected |
|------|--------|----------|
| Create story — success | POST /stories | 201 + body |
| Create story — empty body | POST /stories | 400 + EMPTY_IMPORT_DATA |
| Create story — port returns null | POST /stories | 400 + INVALID_IMPORT_DATA |
| Update story — success | PUT /stories/{uuid} | 200 + body |
| Update story — not found | PUT /stories/{uuid} | 404 + STORY_NOT_FOUND |
| Update story — empty body | PUT /stories/{uuid} | 400 + EMPTY_IMPORT_DATA |
| List entities — success | GET /stories/{uuid}/{type} | 200 + array |
| List entities — story not found | GET /stories/{uuid}/{type} | 404 |
| Get entity — success | GET /stories/{uuid}/{type}/{euuid} | 200 + body |
| Get entity — not found | GET /stories/{uuid}/{type}/{euuid} | 404 |
| Create entity — success | POST /stories/{uuid}/{type} | 201 + body |
| Create entity — story not found | POST /stories/{uuid}/{type} | 404 |
| Create entity — empty body | POST /stories/{uuid}/{type} | 400 |
| Update entity — success | PUT /stories/{uuid}/{type}/{euuid} | 200 + body |
| Update entity — not found | PUT /stories/{uuid}/{type}/{euuid} | 404 |
| Update entity — empty body | PUT /stories/{uuid}/{type}/{euuid} | 400 |
| Delete entity — success | DELETE /stories/{uuid}/{type}/{euuid} | 200 + DELETED |
| Delete entity — not found | DELETE /stories/{uuid}/{type}/{euuid} | 404 |

### 7.2 Service Tests (`StoryCrudServiceTest`)

| Test | Input | Expected |
|------|-------|----------|
| createStory null/empty data | null / {} | null |
| createStory success | valid map | story map with uuid |
| updateStory null/blank uuid | null / "  " | null |
| updateStory null/empty data | null / {} | null |
| updateStory story not found | valid uuid, no story | null |
| updateStory success | valid uuid + data | updated map |
| listEntities null/blank inputs | null storyUuid/entityType | null |
| listEntities story not found | missing uuid | null |
| listEntities unknown type | valid story, bad type | empty list |
| getEntity null/blank inputs | null params | null |
| getEntity story not found | missing uuid | null |
| createEntity null/blank/empty inputs | null params | null |
| createEntity story not found | missing uuid | null |
| updateEntity null/blank/empty inputs | null params | null |
| updateEntity story not found | missing uuid | null |
| deleteEntity null/blank inputs | null params | false |
| deleteEntity story not found | missing uuid | false |

## 8. Files Changed

### New Files (Backend)
| File | Module | Description |
|------|--------|-------------|
| `StoryCrudPort.java` | core | Inbound port interface for admin CRUD |
| `StoryCrudService.java` | core | Domain service implementation |
| `StoryCrudAdminController.java` | adapter-admin | REST controller for sub-entities |
| `StoryCrudServiceTest.java` | core (test) | Service unit tests |
| `StoryCrudAdminControllerTest.java` | adapter-admin (test) | Controller unit tests |

### New Files (Frontend)
| File | Project | Description |
|------|---------|-------------|
| `StoryEditorPage.jsx` | react-admin | Main editing interface |
| `EntityTable.jsx` | react-admin | Generic table with search and text resolution |
| `EntityForm.jsx` | react-admin | Generic creation/edit form |
| `storyApi.js` (updated) | react-admin | Added full Admin CRUD methods |

### Modified Files (Backend)
| File | Module | Changes |
|------|--------|---------|
| `CoreConfig.java` | ms-launcher | Added `StoryCrudPort` bean wiring |
| `StoryAdminController.java` | adapter-admin | Added `GET /api/admin/stories/{uuid}` endpoint |
| All 20 repositories in `core/repository/story/` | core | Added `findByIdStoryAndUuid()` and `deleteByUuid()` methods |




# Version Control
- Created with AI prompts:
  > Set Step/XX=17.  

  > Read all documentation into "documentation_v0" folder to have all information about my project. i wanna to run step XX descripted into Step00_Roadmap file: write all java backend code into "code/backend/java" project using JPA, never add new module, complete all unit-test using mokito to cover 100% of branches-case. write new md file inside documentation_v0 folder with all details, write a section with (endpoint apis, DTO, roles, tables, test cases and business logic). add (or update) openapi documentation into "/code/backend/java/adapter-rest/src/main/resources/openapi" folder with new/changed api, if some api changed write me into md files. create a new simple web example to use new api-interfaces inside new "documentation_v0/website_concepts_v0/v0.XX.0/" folder, if necessary create a new "documentation_v0/website_concepts_v0/v0.XX.0-admin/" folder for dedicated admin web-site sections, for websites use componentes by code/website/html and others last concepts (documentation_v0/website_concepts_v0). add new folder inside "code/tests/robot/test" and write new robot-framework test to check all apis and new components are ok (launcing java backend with sqlite profile to test all). don't look and don't change "backend/python" ,  "backend/aws" and others concepts folder into "website". to execute robot command remember to use ".venv".  

  > Read all documentation into "documentation_v0" folder to have all information about my project. i wanna to run step XX=000 for python  backend. please read all changes about step XX and write python project code using tecnologies defined into README.md file inside projects. I wanna all APIs are 100% compatibile with "code/backend/java/adapter-rest/src/main/resources/openapi" open-api documentation. For python i've sonar qube so complete all unit-test using pyunit and pytest to cover 100% of branches-case. never change files outside "code/backend/python" folders. my robot "code/tests/robot" must works with python project, check it with script inside "code/scripts/dev/" folder. to execute python project and robot command remember to use ".venv".   

  > Read all documentation into "documentation_v0" folder to have all information about my project. i wanna to run step XX for aws backend version inside "code/backend/aws" folder. please read all changes about step XX from java and python versions and write into aws project new code using tecnologies defined into README.md file inside projects and previus code. I wanna all APIs are 100% compatibile with "code/backend/java/adapter-rest/src/main/resources/openapi" open-api documentation. never change files outside "code/backend/aws" folder. my robot "code/tests/robot" must works with new code, never change robot test code.  

  > Read all documentation into "documentation_v0" folder to have all information about my project. read open-api documentation into "/code/backend/java/adapter-rest/src/main/resources/openapi" folder, i wanna to run step XX for frontend "react-admin" and "react-game" , add functionality inside project using react tecnologies defined into README.md file inside projects. In this step never change files outside react projects. Rember to cover code with tests for have 100% sonar coverage. On editors components I wanna change all table column. 

  > read all documentation_v0 folder, i'm developing step=17. Check all API: i wanna API permit change all values into tables, check API if permit change all values (Java, python and AWS editions), check openapi, check robot test anche check "code/frontend/react-admin" project if permit change all values  

  > on "code/backend/react-admin" project I wanna change the sidebar : add a toogle system to show/hide sidebar, when user click on funcionality che sidebar hide, on dashboard sidebar always visible, add footer bar alwasy visbile with (c) notes, title "Paths Games Admin Panel Version: 0.17.1" and remove "Paths Games Admin Panel Version: 0.17.1" from sidebar. move button "hide menu" / "show menu" on footer.  
  
  > i wanna create a new function "fast text creator":a new component to cr eate or edit a text entity into a modal window where user select the story, text id (in new text default max value from stories), show coloums "en" and "it": two rows language short text and long text, without copyright and creator fields. On EntityForm edit component i wanna a modification: where there are "Name Text ID" and "Desc Text ID" remove "text input" and add "paths selector": show a hidden input and a label (on label i wanna see short text in en language) with a edit icon button, button run a tooltip/modal "fast text selector" to select/chage text selected. "fast text selector" must be a search/list text with a button to jump to "fast text creator" to create a new text and select it in automatic. the "paths selector" will be used for others cases: id location on "Loc Neighbors" component for example, so create component we will use in others components.  

  > add "paths selector" to text field: "Title Text ID" on "Story Info", "Narrative Text ID" on "Edit Entity", "Text Go ID" and "Text Back ID" on "Loc Neighbors", "Text ID" on Creators, "Title Text ID" on cards, "Copyright Text ID" on cards, "Narrative Text ID" on "Choices", "Text ID" on "Choice Effects", "Text ID" on "Weather Rules", "Text ID" on "Random Events".   on "EntityForm" where there are "Name Text ID" and "Desc Text ID" in same form, when a user select a "Name text ID" so set "Desc Text ID" with same ID, don't do if select a specific "Desc Text ID".   on "EntityForm" where there are select button add a new button to access to new "fast text creator", on "fast text creator" use "Creators" like fisrt creator into table.  

  > new modification: "input text generator": when a user into a form, click ok "new" into "text id" field, trasform all field into a input text where user insert a text with a button "save" or "X" icon to close, button save disabled without text, when user "save" insert a new text with text value into short text and long text for "en" language, id =min + 1 value, Creators=first creator. after fine save , select the value into original form.  

  > error: when user save with "input text generator" new value, it ovveride others: when insert new text with new text id, after check if new id is selected where user clicked "new" button. error: when user save with "input text generator" new value, new id is not selected on field where user clicked "new" button  

  > on "Loc Neighbors" form i wanna to use "paths selector" into "Location From ID" and "Location To ID", on "Loc Neighbors" direction filed must be a select with list values (into constant file, default list = NORTH/SOUTH/EAST/WEST/ABOVE/BELOW/SKY), Flag Back select 1=YES,0=no, default yes. 

  > use PathsSelector on: 1) "Edit Entity" on field "Specific Location ID". 2) "Event Effects" for fields "Event ID", "Traits to Add", "Traits to Remove", "Item Target ID" . 3) "Items" on fields "Class Permitted ID" and "Class Prohibited ID". 4) "Item Effects" on field "Item ID". 5) "Class Bonuses" on field "class id". 6) "Traits" on fields "Class Permitted ID" and "Class Prohibited ID". 7) Cards on "Creator ID" field. 8) "Text" on "creator id" field. 9) "Choices" on fields "Event ID", "Location ID", "Event to Run ID". 10) "Choice Cond." on "Choice ID" 11) "Choice Effects" on "Choice ID" and "Scelta ID" fields. 12) "Weather Rules" on "Event ID" field. 13) "Random event" on "Event id" field. 14) "Mission Steps" on "Mission ID" and "Completed Event ID" field. after do to the same where key and keys are used.  

  > now check documentations files and check if on entityform there filed actualy text input but could be replaced with select input (with constant values list)

  > add id_Card in "mission", "randon event", "Weather rules", "Choices" and "Choices Effects", "keys", "Creators", "Traits", "Classes", "Items", "Events", "Locations". in Id_Card fields I wanna a new button "new fast card" using same "name id test" and "desc text id", on "title id text" use "name id text", copyright test id use 33 value, creator use the first id disponible. 

  > on cards list show idTextTitle and remove idTextName value, add card id on story info, add card into in difficulties, on storyEditorPage move ErrorAlert and success message to footer. errors: when i save a new card into creators and keys and others from valid text id i've "A text id is required to create a fast card (Name/Desc/Narrative/Text)"

  > change "fast text creator" : when a user click ok "new" text button, focus on text input and permit enter button to save. in all EntityTable, if entity have idCard i wanna the idcard and click event to open the card edit form in modal. on "Story Info" i've "card id" field, add selector like others entity. 

  > on all entityTable and PathsOptionsSelectorModal i wanna reverse the list. on PathsSelector i wanna a new button to set null value. on "Story Info" edit "Copyright Text ID" and "Creator ID" to use selector. when onSaveFastText on FastTextSelectorModal and onSave on FastTextCreatorModal use "Copyright Text ID" and "Creator ID" from Story Info. on "Story info" component move button on top page (on "pg-page-title" row). "Image ID" must be a text_id, "All-Player Coma Location ID" e "All-Player Coma Event ID" e "End Game Event ID" use selector. on "New Fast Card" on form "keys" must use "Desc Text ID". on location form "Event if Counter = 0", "Event if Start Time", "Event if Enter First", "Event if First Time", "Event if Not First Time" with selector. on Events form "Characteristic to Add", "Characteristic to Remove", "Key to Add", "Item to Add ID", "Weather ID", "Next Event ID" use selector. create a constant list of "possibile statistics" in "event effect" form. "event effect" form "Target Class" use selector. on "classes bonus" form on "Statistic" use "possibile statistics" list. on mission form "Completed Event ID" use selector. 

  > Read "documentation_v0" documentation folder. I wanna change "clock_singular_description" and "clock_plural_description" to "id_text_clock_singular" and "id_text_clock_plural". I wanna change all backend projects (java, python, aws), i wanna chagne robot test, i wanna change "code/frontend/react-admin" project too. we're on "0.17.3" version. let's go!

  > edit only java project. in all tables then name start with "list_" and with id_story column i wanna add "id_Story" to primary keys. in all tables then name start with "gaming_" and with id_match column i wanna add id_match to primary keys. i wanna change all "list_" and "match_" with id column: id columns are already autoincrement but the import system must use id values if present into import data: to StoryImportService could be present id values (id_Story or others IDs). If ID values is empty must be generated with autoincrement; if id value is present into request and value is not already presenti into table must be insert into table with id value from input; if id value is presenti into request but is present into table too system must stop with error "story/xx id=yy already present". Remember we have sqlite and postgresql version (check if on postgres sequence must be reset after insert). after i wanna update unit test and robot test. after I wanna you read all sql files and update all MD documentation files into Documentation_v0 folder. let's go!

  > Export JSON is implemented in `StoriesPage.jsx` (button on row and on detail modal). All 22 entity types verified round-trip against admin API and `StoryImportService`. A bugfix in v0.28.2 corrected two camelCase apiTypes (`weatherRules` → `weather-rules`, `globalRandomEvents` → `global-random-events`) that caused Weather Rules and Global Random Events to export empty.

cd /mnt/Dati4/Workspace/pathsgames/code/tests/robot && source /mnt/Dati4/Workspace/pathsgames/.venv/bin/activate && pip install -q -r requirements.txt && python -m robot --variablefile variables/dev.yaml tests/14_admin/story_import.robot

- **Document Version**: 0.37.5
    | Version | Description | Date |
    | --- | --- | --- |
    | 0.17.0 | Admin CRUD APIs | April 25, 2026 |
    | 0.17.1 | Admin stories editor | April 27, 2026 |
    | 0.17.2 | Fix Creator idCard field and admin web project on `react-admin` | April 28, 2026 |
    | 0.17.3 | Fields on Story Info: `id_text_clock_singular`, `id_text_clock_plural` | April 30, 2026 |
    | 0.17.4 | Harmonize primary keys and import ID policy across backends | May 03, 2026 |
    | 0.19.3 | Add style fileds columns into card tables and use into frontend | May 14, 2026 |
    | 0.26.1 | AWS bugfix: duplicate sub-entity ID after mid-list delete in `create_entity` | June 23, 2026 |
    | 0.28.2 | Loc Neighbors "Card Back" column in `EntityTable.jsx`; `handleDuplicateCardBack` in `StoryEditorPage.jsx`; `idCardBack` plain column removed from `storiesEntities.jsx` for neighbors; +10 vitest tests (418 total pass) | June 26, 2026 |
    | 0.28.2 | **Bugfix** Stories export: `handleExport` in `StoriesPage.jsx` used camelCase apiTypes `'weatherRules'` and `'globalRandomEvents'`; admin API requires kebab-case, so those collections exported empty and were lost on reimport. Corrected to `'weather-rules'` / `'global-random-events'`; jsonKey values unchanged. Regression test added; 419 vitest tests pass. | June 26, 2026 |
    | 0.35.8 | Story texts capped at 2000 chars everywhere, matching the widened `short_text` column. New `textLimits.js`/`TextLengthHint.jsx`, applied to `EntityForm`, the texts entity fields, and both fast-text modals. | August 30, 2026 |
    | 0.37.5 | AWS-only cost pass, round 2: new `POST /api/admin/cache/flush`; cache TTL default raised to 3600s; story items gzipped (`_gz`); admin GETs eventually consistent; listing reads `summary` via `GSI2`. No Java/Python change. | September 15, 2026 |

- **Last Updated**: September 15, 2026
- **Status**: Complete



# &lt; Paths Games /&gt;
All source code and informations in this repository are the result of careful and patient development work by developer team, who has made every effort to verify their correctness to the greatest extent possible. If part of the code or any content has been taken from external sources, the original provenance is always cited, in respect of transparency and intellectual property.

Some content and portions of code in this repository were also produced with the support of artificial intelligence tools, whose contribution helped enrich and accelerate the creation of the material. Every piece of information and code fragment has nevertheless been carefully checked and validated with the goal of ensuring the highest quality and reliability of the provided content.

For all details, in-depth information, or requests for clarification, please visit [Paths.Games](https://paths.games/) website



## License
Made with ❤️ by <a href="https://github.com/gamespaths/pathsgames">paths.games dev team</a>
&bull; 
Public projects 
<a href="https://www.gnu.org/licenses/gpl-3.0"  valign="middle"> <img src="https://img.shields.io/badge/License-GPL%20v3-blue?style=plastic" alt="GPL v3" valign="middle" /></a>
*Free Software!*


The software is distributed under the terms of the GNU General Public License v3.0. Use, modification, and redistribution are permitted, provided that any copy or derivative work is released under the same license. The content is provided "as is", without any warranty, express or implied.


Narrative Content & Assets: The story, dialogues, characters, sounds, musics, paint, all artist contents and world-building (located on /data folder) are NOT open source. They are licensed under Creative Commons Attribution-NonCommercial-NoDerivatives 4.0 (CC BY-NC-ND 4.0).


(ITA) Il software è distribuito secondo i termini della GNU General Public License v3.0. L'uso, la modifica e la ridistribuzione sono consentiti, a condizione che ogni copia o lavoro derivato sia rilasciato con la stessa licenza. Il contenuto è fornito "così com'è", senza alcuna garanzia, esplicita o implicita.
