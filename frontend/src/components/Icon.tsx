import React from 'react'
import {
  Activity, ArrowDownRight, ArrowUpRight, BarChart3, Bell, BookOpen, Boxes, BriefcaseBusiness, Check,
  ChevronDown, ChevronRight, CircleHelp, Clock3, Code2, Command, Database, File, FileChartColumn, FileCode2,
  FileImage, FileSpreadsheet, FileText, FolderKanban, Gauge, Headset, KeyRound, Layers3, LayoutDashboard,
  LibraryBig, Megaphone, MessageSquareText, Network, PanelLeftClose, PanelLeftOpen, Plus, Search, Settings2,
  ShieldCheck, Sparkles, UploadCloud, UserRound, Users, Workflow, X, type LucideIcon,
} from 'lucide-react'

export const iconMap: Record<string, LucideIcon> = {
  activity: Activity, 'bar-chart': BarChart3, bell: Bell, 'book-open': BookOpen, boxes: Boxes,
  briefcase: BriefcaseBusiness, 'briefcase-business': BriefcaseBusiness, check: Check, 'chevron-down': ChevronDown,
  'chevron-right': ChevronRight, clock: Clock3, code: Code2, command: Command, database: Database, file: File,
  'file-chart': FileChartColumn, 'file-code': FileCode2, 'file-image': FileImage, 'file-sheet': FileSpreadsheet,
  'file-text': FileText, 'folder-kanban': FolderKanban, gauge: Gauge, headset: Headset, help: CircleHelp,
  key: KeyRound, layers: Layers3, dashboard: LayoutDashboard, library: LibraryBig, megaphone: Megaphone,
  message: MessageSquareText, network: Network, plus: Plus, search: Search, settings: Settings2,
  shield: ShieldCheck, 'shield-check': ShieldCheck, sparkles: Sparkles, upload: UploadCloud, user: UserRound,
  users: Users, workflow: Workflow, x: X, 'arrow-up': ArrowUpRight, 'arrow-down': ArrowDownRight,
  'panel-close': PanelLeftClose, 'panel-open': PanelLeftOpen,
}

export function Icon({ name, size = 18, strokeWidth = 1.8, className }: { name: string; size?: number; strokeWidth?: number; className?: string }) {
  const Component = iconMap[name] || Sparkles
  return <Component size={size} strokeWidth={strokeWidth} className={className} />
}

