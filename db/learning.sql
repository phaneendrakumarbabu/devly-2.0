BEGIN;
CREATE TABLE IF NOT EXISTS devly_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  archived_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS devly_open_run ON devly_runs (learner) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS devly_history ON devly_runs (learner, archived_at DESC);
CREATE TABLE IF NOT EXISTS devly_answers (
  run_id uuid NOT NULL REFERENCES devly_runs(id) ON DELETE CASCADE,
  seq integer NOT NULL CHECK (seq >= 0),
  topic smallint NOT NULL CHECK (topic BETWEEN 0 AND 3),
  item smallint NOT NULL CHECK (item BETWEEN 0 AND 6),
  choice smallint NOT NULL CHECK (choice BETWEEN 0 AND 2),
  correct boolean NOT NULL,
  answered_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (run_id, seq)
);
CREATE TABLE IF NOT EXISTS devly_mentor_events (
  learner text NOT NULL,
  event_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('bounds','name','type','division','syntax','recursion','other')),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (learner, event_id)
);
CREATE INDEX IF NOT EXISTS devly_mentor_recent ON devly_mentor_events (learner, recorded_at DESC);
CREATE TABLE IF NOT EXISTS devly_classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace text NOT NULL,
  title text NOT NULL,
  instructor text NOT NULL,
  invite text NOT NULL DEFAULT replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (workspace, invite)
);
CREATE INDEX IF NOT EXISTS devly_instructor ON devly_classes (workspace, instructor);
CREATE TABLE IF NOT EXISTS devly_enrollments (
  class_id uuid NOT NULL REFERENCES devly_classes(id) ON DELETE CASCADE,
  learner text NOT NULL,
  alias text NOT NULL,
  joined_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (class_id, learner)
);
CREATE INDEX IF NOT EXISTS devly_enrolled ON devly_enrollments (learner, class_id);
CREATE TABLE IF NOT EXISTS devly_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES devly_classes(id) ON DELETE CASCADE,
  title text NOT NULL,
  target smallint NOT NULL CHECK (target BETWEEN 1 AND 50),
  published_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  due date NOT NULL,
  closed boolean NOT NULL DEFAULT false,
  difficulty text NOT NULL DEFAULT 'standard' CHECK (difficulty IN ('standard','intermediate','hard')),
  topic_focus text NOT NULL DEFAULT 'all',
  min_pass_rate smallint NOT NULL DEFAULT 60 CHECK (min_pass_rate BETWEEN 50 AND 100),
  instructions text NOT NULL DEFAULT '',
  subject text NOT NULL DEFAULT 'python'
);
ALTER TABLE devly_assignments ADD COLUMN IF NOT EXISTS difficulty text NOT NULL DEFAULT 'standard';
ALTER TABLE devly_assignments ADD COLUMN IF NOT EXISTS topic_focus text NOT NULL DEFAULT 'all';
ALTER TABLE devly_assignments ADD COLUMN IF NOT EXISTS min_pass_rate smallint NOT NULL DEFAULT 60;
ALTER TABLE devly_assignments ADD COLUMN IF NOT EXISTS instructions text NOT NULL DEFAULT '';
ALTER TABLE devly_assignments ADD COLUMN IF NOT EXISTS subject text NOT NULL DEFAULT 'python';
CREATE INDEX IF NOT EXISTS devly_assigned ON devly_assignments (class_id, published_at DESC);
CREATE TABLE IF NOT EXISTS devly_placement_plans (
  learner text PRIMARY KEY,
  plan jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE IF NOT EXISTS devly_proctor_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES devly_classes(id) ON DELETE CASCADE,
  assignment_id uuid REFERENCES devly_assignments(id) ON DELETE CASCADE,
  learner text NOT NULL,
  alias text NOT NULL,
  event_type text NOT NULL CHECK (event_type IN (
    'start','tab_switch','window_blur','fullscreen_exit',
    'copy_attempt','paste_attempt','context_menu','shortcut_blocked',
    'auto_submit','completed','disqualified'
  )),
  detail text NOT NULL DEFAULT '',
  score smallint,
  total smallint,
  violations smallint NOT NULL DEFAULT 0,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS devly_proctor_class_time ON devly_proctor_events (class_id, recorded_at DESC);
COMMIT;
