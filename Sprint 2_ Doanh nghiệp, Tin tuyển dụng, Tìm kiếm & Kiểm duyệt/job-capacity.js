'use strict';

const TERMINAL_APPLICATION_STATES = new Set(['rejected', 'withdrawn']);

function activeApplicationCounts(db) {
  const counts = new Map();
  const hired = new Map();
  for (const application of db.applications || []) {
    if (TERMINAL_APPLICATION_STATES.has(application.status)) continue;
    counts.set(application.jobId, (counts.get(application.jobId) || 0) + 1);
    if (application.status === 'hired') hired.set(application.jobId, (hired.get(application.jobId) || 0) + 1);
  }
  counts.hired = hired;
  return counts;
}

function activeApplicationCount(db, jobId, counts = activeApplicationCounts(db)) {
  return counts.get(jobId) || 0;
}

function hiredApplicationCount(db, jobId, counts = activeApplicationCounts(db)) {
  if (counts && counts.hired instanceof Map) return counts.hired.get(jobId) || 0;
  let hired = 0;
  for (const application of db.applications || []) {
    if (application.jobId === jobId && application.status === 'hired') hired += 1;
  }
  return hired;
}

function hasOpenPositions(db, job, counts = activeApplicationCounts(db)) {
  if (!job) return false;
  const headcount = Math.max(1, Number(job.headcount) || 1);
  if (hiredApplicationCount(db, job.id, counts) >= headcount) return false;
  const maxApplications = Number(job.maxApplications);
  if (Number.isFinite(maxApplications) && maxApplications >= 1) {
    return activeApplicationCount(db, job.id, counts) < maxApplications;
  }
  return true;
}

module.exports = { activeApplicationCount, activeApplicationCounts, hiredApplicationCount, hasOpenPositions };
