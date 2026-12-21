import { create } from 'zustand'
import type { Task } from '../types'

/** 不需保存的暫態 UI 狀態 */
interface Transient {
  taskEditor: { open: boolean; task: Task | null; defaults?: Partial<Task> }
  openTaskEditor: (task?: Task | null, defaults?: Partial<Task>) => void
  closeTaskEditor: () => void
  chatMemberId: string | null
  openChat: (id: string | null) => void
  searchOpen: boolean
  setSearch: (v: boolean) => void
  celebrate: number
  fireCelebrate: () => void
}

export const useTransient = create<Transient>((set) => ({
  taskEditor: { open: false, task: null },
  openTaskEditor: (task = null, defaults) => set({ taskEditor: { open: true, task, defaults } }),
  closeTaskEditor: () => set((s) => ({ taskEditor: { ...s.taskEditor, open: false } })),
  chatMemberId: null,
  openChat: (id) => set({ chatMemberId: id }),
  searchOpen: false,
  setSearch: (v) => set({ searchOpen: v }),
  celebrate: 0,
  fireCelebrate: () => set((s) => ({ celebrate: s.celebrate + 1 })),
}))
