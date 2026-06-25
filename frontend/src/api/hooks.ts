import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import type { Project, Node, SearchResult, Tag, Collection, SimilarResult } from './types'

// ─── Projects ─────────────────────────────────────────────────────────────────
export const useProjects = () =>
  useQuery({ queryKey: ['projects'], queryFn: () => api.get<Project[]>('/projects') })

export const useProject = (id: string) =>
  useQuery({ queryKey: ['projects', id], queryFn: () => api.get<Project>(`/projects/${id}`), enabled: !!id })

export const useCreateProject = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Partial<Project>) => api.post<Project>('/projects', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects'] }),
  })
}

export const useUpdateProject = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<Project> & { id: string }) => api.patch<Project>(`/projects/${id}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects'] }),
  })
}

export const useDeleteProject = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete(`/projects/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects'] }),
  })
}

// ─── Nodes ────────────────────────────────────────────────────────────────────
export interface NodeFilters {
  project_id?: string
  type?: string
  status?: string
  collection_id?: string
  q?: string
  limit?: number
  offset?: number
}

export const useNodes = (filters: NodeFilters = {}) => {
  const params = new URLSearchParams()
  Object.entries(filters).forEach(([k, v]) => { if (v !== undefined && v !== '') params.set(k, String(v)) })
  return useQuery({
    queryKey: ['nodes', filters],
    queryFn: () => api.get<SearchResult>(`/nodes?${params}`),
  })
}

export const useNode = (id: string) =>
  useQuery({ queryKey: ['nodes', id], queryFn: () => api.get<Node>(`/nodes/${id}`), enabled: !!id })

export const useCreateNode = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Partial<Node>) => api.post<Node>('/nodes', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['nodes'] }),
  })
}

export const useUpdateNode = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<Node> & { id: string }) => api.patch<Node>(`/nodes/${id}`, body),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['nodes'] })
      qc.invalidateQueries({ queryKey: ['nodes', vars.id] })
    },
  })
}

export const useDeleteNode = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete(`/nodes/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['nodes'] }),
  })
}

// ─── Tags ─────────────────────────────────────────────────────────────────────
export const useTags = () =>
  useQuery({ queryKey: ['tags'], queryFn: () => api.get<Tag[]>('/tags') })

export const useCreateTag = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Partial<Tag>) => api.post<Tag>('/tags', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tags'] }),
  })
}

// ─── Collections ──────────────────────────────────────────────────────────────
export const useCollections = () =>
  useQuery({ queryKey: ['collections'], queryFn: () => api.get<Collection[]>('/collections') })

// ─── Search ───────────────────────────────────────────────────────────────────
export const useSemanticSearch = (query: string, enabled = false) =>
  useQuery({
    queryKey: ['search', 'semantic', query],
    queryFn: () => api.post<SimilarResult[]>('/search/query', { query, top_k: 20 }),
    enabled: enabled && query.length > 2,
  })

export const useSimilar = (nodeId: string) =>
  useQuery({
    queryKey: ['search', 'similar', nodeId],
    queryFn: () => api.get<SimilarResult[]>(`/search/similar/${nodeId}`),
    enabled: !!nodeId,
  })

export const useNodeLinks = (nodeId: string) =>
  useQuery({
    queryKey: ['links', nodeId],
    queryFn: () => api.get<{ outgoing: unknown[]; incoming: unknown[] }>(`/links/node/${nodeId}`),
    enabled: !!nodeId,
  })

export const useCreateLink = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { source_id: string; target_id: string; link_type?: string; label?: string }) =>
      api.post('/links', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['links'] }),
  })
}
