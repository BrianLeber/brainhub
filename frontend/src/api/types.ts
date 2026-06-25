export type NodeType = 'doc' | 'task' | 'record' | 'note'

export interface Tag {
  id: string
  name: string
  color: string
}

export interface BoardColumn {
  id: string
  project_id: string
  name: string
  color: string
  order_idx: number
}

export interface Project {
  id: string
  name: string
  description?: string
  color: string
  icon?: string
  created_at: string
  updated_at: string
  board_columns: BoardColumn[]
}

export interface Node {
  id: string
  type: NodeType
  title: string
  content?: unknown
  status?: string
  project_id?: string
  collection_id?: string
  order_idx: number
  created_at: string
  updated_at: string
  tags: Tag[]
  extra: Record<string, unknown>
}

export interface NodeSummary {
  id: string
  type: NodeType
  title: string
  status?: string
  project_id?: string
  updated_at: string
  tags: Tag[]
}

export interface SearchResult {
  nodes: NodeSummary[]
  total: number
}

export interface NodeLink {
  id: string
  source_id: string
  target_id: string
  link_type: string
  label?: string
  created_at: string
}

export interface Collection {
  id: string
  project_id?: string
  name: string
  description?: string
  fields: CollectionField[]
  created_at: string
  updated_at: string
}

export interface CollectionField {
  name: string
  type: 'text' | 'number' | 'boolean' | 'date' | 'select'
  options?: string[]
}

export interface SimilarResult {
  node: NodeSummary
  score: number
}
