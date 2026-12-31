export type PromptAction = 'qa' | 'summarize' | 'continue'

export type PromptPreset = {
  id: string
  title: string
  description: string
  prompt: string
  category: '总结' | '写作' | '分析' | '协作' | '产品'
  icon: string
  tone: 'blue' | 'teal' | 'violet' | 'orange' | 'rose'
  action: PromptAction
}

export const promptPresets: PromptPreset[] = [
  {
    id: 'executive-summary',
    title: '一键提炼执行摘要',
    description: '把长文档压缩成结论、依据和下一步行动。',
    prompt: '请阅读当前文档，输出一份面向管理层的执行摘要。要求：先给出三条核心结论，再列出支撑依据，最后给出下一步行动建议和时间优先级。',
    category: '总结',
    icon: 'gauge',
    tone: 'blue',
    action: 'summarize',
  },
  {
    id: 'leadership-report',
    title: '生成领导汇报版',
    description: '将内容重组为适合汇报的简洁表达。',
    prompt: '请基于当前文档生成一页式领导汇报稿。结构包括：当前进展、关键成果、主要风险、需要的支持、下一阶段计划。语言要克制、具体，不夸大。',
    category: '总结',
    icon: 'workflow',
    tone: 'violet',
    action: 'summarize',
  },
  {
    id: 'next-step-plan',
    title: '补齐下一步计划',
    description: '顺着文档结尾生成可执行的后续段落。',
    prompt: '请基于当前文档的结尾继续写一段下一步执行计划。要求写清负责人角色、关键动作、时间节奏和验收标准，内容可直接插入正文。',
    category: '写作',
    icon: 'sparkles',
    tone: 'teal',
    action: 'continue',
  },
  {
    id: 'formal-rewrite',
    title: '改写成正式公文',
    description: '保留事实，调整为正式、清晰的企业表达。',
    prompt: '请把当前文档改写为正式的企业公文表达。保留所有事实和数字，删除口语化、重复和模糊措辞，使用清晰的标题层级。',
    category: '写作',
    icon: 'file-text',
    tone: 'blue',
    action: 'qa',
  },
  {
    id: 'three-conclusions',
    title: '压缩成三条结论',
    description: '从长文中提炼最值得阅读的三个判断。',
    prompt: '请把当前文档压缩成三条最重要的结论。每条结论不超过 60 个汉字，并附一条来自文档的依据。',
    category: '写作',
    icon: 'message',
    tone: 'orange',
    action: 'qa',
  },
  {
    id: 'risk-audit',
    title: '检查风险与遗漏',
    description: '从执行、合规和协作角度找问题。',
    prompt: '请以严格的产品评审视角检查当前文档，识别执行风险、合规风险、依赖遗漏和定义不清之处。按风险等级排序，并给出可操作的修改建议。',
    category: '分析',
    icon: 'shield-check',
    tone: 'orange',
    action: 'qa',
  },
  {
    id: 'todo-extract',
    title: '提取待办事项',
    description: '把方案内容转成责任明确的行动清单。',
    prompt: '请从当前文档中提取所有待办事项，整理为表格：事项、建议负责人角色、截止时间、完成标准。不要编造文档中没有出现的任务。',
    category: '协作',
    icon: 'users',
    tone: 'teal',
    action: 'qa',
  },
  {
    id: 'meeting-minutes',
    title: '生成会议纪要',
    description: '从讨论内容整理决策、分歧和行动项。',
    prompt: '请根据当前文档整理一份会议纪要，包含参会角色、讨论要点、关键决策、未决问题和行动项。行动项必须标明责任角色和期限。',
    category: '协作',
    icon: 'users',
    tone: 'violet',
    action: 'summarize',
  },
  {
    id: 'version-changes',
    title: '查询版本变更',
    description: '结合历史快照说明这次改了什么。',
    prompt: '请查询当前文档的历史版本，比较最近几个版本的主要变化，并说明哪些决策或数字发生了调整。引用对应的版本记录。',
    category: '协作',
    icon: 'layers',
    tone: 'blue',
    action: 'qa',
  },
  {
    id: 'cross-doc-research',
    title: '跨文档关联研究',
    description: '搜索相关文档并建立证据联系。',
    prompt: '请搜索与当前文档相关的其他协作文档，找到至少两篇资料，比较它们的观点，并说明当前文档还需要补充哪些证据或定义。',
    category: '分析',
    icon: 'search',
    tone: 'teal',
    action: 'qa',
  },
  {
    id: 'requirement-review',
    title: '产品需求评审',
    description: '检查目标、范围、指标与验收条件。',
    prompt: '请以产品需求评审专家身份检查当前文档。指出目标是否清晰、范围是否可控、指标是否可量化、验收标准是否完整，并按优先级给出修改建议。',
    category: '产品',
    icon: 'boxes',
    tone: 'violet',
    action: 'qa',
  },
  {
    id: 'citation-check',
    title: '引用与事实核验',
    description: '检查关键结论是否有文档证据支撑。',
    prompt: '请逐条核验当前文档中的关键数字和结论，标记哪些有明确依据、哪些需要补充来源、哪些可能存在逻辑跳跃。不要编造引用。',
    category: '分析',
    icon: 'shield-check',
    tone: 'rose',
    action: 'qa',
  },
]

export const promptCategories = ['全部', '总结', '写作', '分析', '协作', '产品'] as const
