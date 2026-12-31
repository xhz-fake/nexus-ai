export type User = {
  id: number
  username: string
  display_name: string
  email?: string
  role: 'ADMIN' | 'USER'
  avatar_color: string
}

export type KB = {
  id: number
  name: string
  description: string
  icon: string
  color: string
  category: string
  visibility: 'organization' | 'restricted'
  owner_id: number
  document_count: number
  chunk_count: number
  size_bytes: number
  quality_score: number
  status: 'healthy' | 'syncing' | 'provisioning'
  retrieval_mode: string
  retrieval_label: string
  embedding_model: string
  members: { id: number; display_name: string; username: string; avatar_color: string; role: string }[]
  member_count: number
  created_at: string
  updated_at: string
}

export type Document = {
  id: number
  kb_id: number
  name: string
  file_type: string
  size_bytes: number
  status: 'ready' | 'processing' | 'needs_review'
  chunk_count: number
  page_count: number
  summary: string
  uploaded_by: number
  created_at: string
  updated_at: string
  knowledge_base?: string
  kb_color?: string
}

export type AppConfig = {
  id: number
  name: string
  description: string
  icon: string
  accent: string
  kb_ids: number[]
  model: string
  strategy: string
  question_count: number
  accuracy: number
  status: string
}

export type Activity = {
  id: number
  actor: string
  action: string
  target: string
  kind: string
  created_at: string
}

export type Overview = {
  greeting_name: string
  stats: {
    knowledge_bases: number
    documents: number
    chunks: number
    members: number
    queries_today: number
    quality: number
    citation_rate: number
    answer_accuracy: number
    queries_delta: number
    quality_delta: number
  }
  trend: { date: string; queries: number; citations: number; accuracy: number }[]
  knowledge_bases: KB[]
  recent_documents: Document[]
  activities: Activity[]
  apps: AppConfig[]
  health: {
    retrieval_p95: number
    generation_p95: number
    index_freshness: number
    error_rate: number
    vector_store: string
    object_storage: string
    model_gateway: string
  }
}

export type Citation = {
  index: number
  chunk_id: number
  document: string
  page: number
  heading: string
  score: number
  snippet: string
  knowledge_base?: string
}

export type Message = {
  id: number
  session_id: number
  role: 'user' | 'assistant'
  content: string
  citations: Citation[]
  latency_ms: number
  created_at: string
}

export type ChatSession = {
  id: number
  user_id: number
  app_id: number
  title: string
  created_at: string
  updated_at: string
  updated_label: string
  app_name: string
  app_icon: string
  app_accent: string
  preview?: string
  messages?: Message[]
  latest_agent_run?: AgentRun
}

export type AgentStep = {
  name: string
  type?: string
  duration: number
  detail?: string
  status: string
}

export type AgentRun = {
  id: number
  title: string
  status: 'success' | 'needs_review' | 'failed'
  duration_ms: number
  steps: AgentStep[]
  created_at: string
}

export type RetrievalResult = {
  chunk_id: number
  doc_id: number
  kb_id: number
  document: string
  file_type: string
  knowledge_base: string
  page: number
  heading: string
  content: string
  snippet: string
  score: number
  vector_raw: number
  keyword_raw: number
  rank: number
  strategy: string
  strategy_label: string
}

export type StrategyComparison = {
  strategy: string
  label: string
  description: string
  latency_ms: number
  results: RetrievalResult[]
}

export type EvaluationRun = {
  id: number
  suite_id: number
  name: string
  strategy: string
  status: string
  metrics: {
    context_recall: number
    answer_accuracy: number
    faithfulness: number
    latency_ms: number
  }
  case_count: number
  created_at: string
  suite_name?: string
}

export type EditorMember = {
  id: number
  username: string
  display_name: string
  avatar_color: string
  role: 'owner' | 'editor' | 'commenter'
  last_active?: string
}

export type EditorDocument = {
  id: number
  title: string
  excerpt: string
  content_html?: string
  owner_id: number
  folder: string
  icon: string
  color: string
  status: string
  word_count: number
  version: number
  is_starred: number
  created_at: string
  updated_at: string
  members: EditorMember[]
  revision_count: number
  online_users?: { id: number; display_name: string; avatar_color: string; role: string }[]
}

export type EditorRevision = {
  id: number
  doc_id: number
  label: string
  version: number
  created_at: string
  author: string
  excerpt: string
  word_count: number
}

export type EditorToolCall = {
  name: string
  args: Record<string, unknown>
  result_summary: string
  duration_ms: number
  status: string
}

export type EditorAIResponse = {
  id: number
  answer: string
  tool_calls: EditorToolCall[]
  mode: string
  suggested_text?: string | null
  latency_ms: number
}

export type EditorAIMessage = {
  id: number
  role: 'user' | 'assistant'
  content: string
  meta: {
    tool_calls?: EditorToolCall[]
    mode?: string
    action?: string
    suggested_text?: string | null
    latency_ms?: number
    model?: string
  }
  created_at: string
}
