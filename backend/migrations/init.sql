CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── Projects / Workspaces ────────────────────────────────────────────────────
CREATE TABLE projects (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  description TEXT,
  color       VARCHAR(7) DEFAULT '#6366f1',
  icon        TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ─── Tags ─────────────────────────────────────────────────────────────────────
CREATE TABLE tags (
  id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name  TEXT UNIQUE NOT NULL,
  color VARCHAR(7) DEFAULT '#64748b'
);

-- ─── Collections (structured tables within a project, like Airtable tables) ──
CREATE TABLE collections (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID REFERENCES projects(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  description TEXT,
  fields      JSONB DEFAULT '[]',   -- field schema definitions
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ─── Board Columns (per-project kanban status columns) ────────────────────────
CREATE TABLE board_columns (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID REFERENCES projects(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  color       VARCHAR(7) DEFAULT '#64748b',
  order_idx   INTEGER NOT NULL DEFAULT 0
);

-- Seed default columns (used when a project is created)
-- Projects get columns via INSERT after project creation

-- ─── Nodes (the universal content unit) ──────────────────────────────────────
CREATE TABLE nodes (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type          VARCHAR(50) NOT NULL CHECK (type IN ('doc','task','record','note')),
  title         TEXT NOT NULL DEFAULT '',
  content       JSONB,                       -- TipTap JSON for docs/notes; field values for records
  status        TEXT,                         -- task/card status; maps to board column name
  project_id    UUID REFERENCES projects(id) ON DELETE SET NULL,
  collection_id UUID REFERENCES collections(id) ON DELETE SET NULL,
  order_idx     FLOAT DEFAULT 0,              -- position within a board column or table
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW(),
  extra         JSONB DEFAULT '{}'
);

CREATE INDEX idx_nodes_project  ON nodes(project_id);
CREATE INDEX idx_nodes_type     ON nodes(type);
CREATE INDEX idx_nodes_status   ON nodes(status);
CREATE INDEX idx_nodes_updated  ON nodes(updated_at DESC);

-- ─── Node ↔ Tag ───────────────────────────────────────────────────────────────
CREATE TABLE node_tags (
  node_id UUID REFERENCES nodes(id) ON DELETE CASCADE,
  tag_id  UUID REFERENCES tags(id)  ON DELETE CASCADE,
  PRIMARY KEY (node_id, tag_id)
);

-- ─── Explicit Node Links ──────────────────────────────────────────────────────
CREATE TABLE node_links (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id   UUID NOT NULL REFERENCES nodes(id) ON DELETE CASCADE,
  target_id   UUID NOT NULL REFERENCES nodes(id) ON DELETE CASCADE,
  link_type   VARCHAR(50) DEFAULT 'related',  -- 'related','blocks','child','parent','ref'
  label       TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (source_id, target_id, link_type)
);

CREATE INDEX idx_links_source ON node_links(source_id);
CREATE INDEX idx_links_target ON node_links(target_id);

-- ─── Vector Embeddings ────────────────────────────────────────────────────────
CREATE TABLE node_embeddings (
  node_id    UUID PRIMARY KEY REFERENCES nodes(id) ON DELETE CASCADE,
  embedding  vector(384),
  model      TEXT DEFAULT 'all-MiniLM-L6-v2',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_embeddings_vector ON node_embeddings
  USING hnsw (embedding vector_cosine_ops);

-- ─── Triggers: updated_at ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_nodes_updated      BEFORE UPDATE ON nodes       FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER trg_projects_updated   BEFORE UPDATE ON projects     FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER trg_collections_updated BEFORE UPDATE ON collections FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- ─── Seed: example project ────────────────────────────────────────────────────
INSERT INTO projects (id, name, description, color)
VALUES ('00000000-0000-0000-0000-000000000001', 'Getting Started', 'Your first BrainHub project', '#6366f1');

INSERT INTO board_columns (project_id, name, color, order_idx) VALUES
  ('00000000-0000-0000-0000-000000000001', 'Backlog',     '#94a3b8', 0),
  ('00000000-0000-0000-0000-000000000001', 'In Progress', '#3b82f6', 1),
  ('00000000-0000-0000-0000-000000000001', 'Review',      '#f59e0b', 2),
  ('00000000-0000-0000-0000-000000000001', 'Done',        '#22c55e', 3);

INSERT INTO nodes (type, title, content, project_id, status) VALUES
  ('doc', 'Welcome to BrainHub',
   '{"type":"doc","content":[{"type":"heading","attrs":{"level":1},"content":[{"type":"text","text":"Welcome to BrainHub"}]},{"type":"paragraph","content":[{"type":"text","text":"BrainHub is your unified knowledge and planning center. Every piece of information is a node — documents, tasks, records, and notes all live in the same database and can be linked, searched, and queried by AI agents."}]},{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Views"}]},{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","marks":[{"type":"bold"}],"text":"Table"},{"type":"text","text":" — spreadsheet view of any project or collection"}]}]},{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","marks":[{"type":"bold"}],"text":"Board"},{"type":"text","text":" — kanban view for tasks and projects"}]}]},{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","marks":[{"type":"bold"}],"text":"Wiki"},{"type":"text","text":" — rich document editor for narrative content"}]}]},{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","marks":[{"type":"bold"}],"text":"Graph"},{"type":"text","text":" — visual map of linked nodes"}]}]}]}]}',
   '00000000-0000-0000-0000-000000000001', null),
  ('task', 'Set up your first project', null, '00000000-0000-0000-0000-000000000001', 'Backlog'),
  ('task', 'Explore the Board view',    null, '00000000-0000-0000-0000-000000000001', 'Backlog'),
  ('note', 'Ideas scratch pad',         '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Drop rough ideas here..."}]}]}', '00000000-0000-0000-0000-000000000001', null);
