const BASE = '/api'

function getHeaders() {
  const token = localStorage.getItem('token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

async function request(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: getHeaders(),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (res.status === 401) {
    localStorage.removeItem('token')
    window.location.href = '/login'
    return
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Request failed' }))
    throw new Error(err.detail || 'Request failed')
  }
  return res.json()
}

export const api = {
  // Auth
  login: (username, password) => request('POST', '/auth/login', { username, password }),
  verify2fa: (temp_token, code) => request('POST', '/auth/verify-2fa', { temp_token, code }),
  setup2fa: () => request('POST', '/auth/setup-2fa'),
  get2faStatus: () => request('GET', '/auth/2fa-status'),
  disable2fa: () => request('DELETE', '/auth/2fa'),

  // Containers
  getContainers: () => request('GET', '/containers'),
  getLogs: (id) => request('GET', `/containers/${id}/logs`),
  getContainerStats: (id) => request('GET', `/containers/${id}/stats`),
  getAllContainerStats: () => request('GET', '/containers/stats/all'),
  getContainerStatsHistory: (id) => request('GET', `/containers/${id}/stats/history`),
  startContainer: (id) => request('POST', `/containers/${id}/start`),
  stopContainer: (id) => request('POST', `/containers/${id}/stop`),
  removeContainer: (id) => request('DELETE', `/containers/${id}`),
  deployContainer: (data) => request('POST', '/containers/deploy', data),
  backupContainer: (id) => request('POST', `/containers/${id}/backup`),

  // Images
  getImages: () => request('GET', '/images'),
  pullImage: (image) => request('POST', '/images/pull', { image }),
  removeImage: (id) => request('DELETE', `/images/${id}`),

  // Networks
  getNetworks: () => request('GET', '/networks'),
  createNetwork: (data) => request('POST', '/networks', data),
  removeNetwork: (id) => request('DELETE', `/networks/${id}`),

  // App Store
  appStoreDeploy: (data) => request('POST', '/appstore/deploy', data),

  // Stacks
  getStacks: () => request('GET', '/stacks'),
  deployStack: (data) => request('POST', '/stacks/deploy', data),
  removeStack: (name) => request('DELETE', `/stacks/${name}`),

  // Events
  getEvents: () => request('GET', '/events'),

  // Activity
  getActivity: (params = {}) => {
    const qs = new URLSearchParams(params).toString()
    return request('GET', `/activity${qs ? '?' + qs : ''}`)
  },

  // Sessions
  getSessions: () => request('GET', '/sessions'),
  revokeSession: (hash) => request('DELETE', `/sessions/${hash}`),

  // Schedules
  getSchedules: () => request('GET', '/schedules'),
  createSchedule: (data) => request('POST', '/schedules', data),
  deleteSchedule: (id) => request('DELETE', `/schedules/${id}`),

  // Templates
  getTemplates: () => request('GET', '/templates'),
  createTemplate: (data) => request('POST', '/templates', data),
  deployTemplate: (id) => request('POST', `/templates/${id}/deploy`),
  deleteTemplate: (id) => request('DELETE', `/templates/${id}`),

  // Backups
  getBackups: () => request('GET', '/backups'),
  restoreBackup: (data) => request('POST', '/backups/restore', data),
  deleteBackup: (filename) => request('DELETE', `/backups/${filename}`),

  // Stats
  getStats: () => request('GET', '/stats'),
}

export function terminalWsUrl(containerId) {
  const token = localStorage.getItem('token')
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${window.location.host}/api/containers/${containerId}/terminal?token=${token}`
}

export function logsStreamUrl(containerId) {
  const token = localStorage.getItem('token')
  return `${BASE}/containers/${containerId}/logs/stream?token=${token}`
}

export async function downloadBackup(filename) {
  const res = await fetch(`${BASE}/backups/${filename}/download`, { headers: getHeaders() })
  if (!res.ok) throw new Error('Download failed')
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
