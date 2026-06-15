const BASE = 'http://localhost:3001'

export const getIncidents = () =>
  fetch(`${BASE}/api/incidents`).then(r => r.json())

export const getIncident = (id) =>
  fetch(`${BASE}/api/incidents/${id}`).then(r => r.json())

export const patchStatus = (id, status) =>
  fetch(`${BASE}/api/incidents/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  }).then(r => r.json())

export const getDlqStatus = () =>
  fetch(`${BASE}/api/incidents/dlq/status`).then(r => r.json())

export const imageUrl = (filename) => `${BASE}/uploads/${filename}`
