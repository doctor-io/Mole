import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { BurrowApi, TaskExit, TaskLine } from '../src/shared/types';

function subscribe<T>(channel: string, cb: (v: T) => void) {
  const listener = (_e: IpcRendererEvent, v: T) => cb(v);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const api: BurrowApi = {
  info: () => ipcRenderer.invoke('info'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (s) => ipcRenderer.invoke('settings:set', s),
  status: () => ipcRenderer.invoke('status'),
  analyze: (p, refresh) => ipcRenderer.invoke('analyze', p, refresh),
  apps: () => ipcRenderer.invoke('apps'),
  history: (limit) => ipcRenderer.invoke('history', limit),
  cleanPreview: () => ipcRenderer.invoke('clean:preview'),
  taskPlan: (kind) => ipcRenderer.invoke('task:plan', kind),
  runTask: (kind) => ipcRenderer.invoke('task:run', kind),
  cancelTask: (id) => ipcRenderer.invoke('task:cancel', id),
  onTaskLine: (cb) => subscribe<TaskLine>('task:line', cb),
  onTaskExit: (cb) => subscribe<TaskExit>('task:exit', cb),
  appIcon: (p) => ipcRenderer.invoke('app:icon', p),
  reveal: (p) => ipcRenderer.invoke('shell:reveal', p),
  trash: (p) => ipcRenderer.invoke('shell:trash', p),
  openInTerminal: (args) => ipcRenderer.invoke('shell:terminal', args),
  pickFolder: () => ipcRenderer.invoke('dialog:folder'),
};

contextBridge.exposeInMainWorld('burrow', api);
