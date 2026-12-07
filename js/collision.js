/**
 * collision.js
 * Geometric collision detection for winding tubes, static/moving obstacles,
 * target collectors, power-up orbs, and permitted gameplay boundaries.
 */
(function (global) {
  'use strict';

  const GQ = (global.GQ = global.GQ || {});

  function closestPointOnSegment(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    if (lenSq === 0) {
      return { x: ax, y: ay, t: 0 };
    }
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
    return {
      x: ax + abx * t,
      y: ay + aby * t,
      t
    };
  }

  function distanceToTube(px, py, points) {
    let minDist = Infinity;
    let best = { x: px, y: py, segIndex: 0 };
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const pt = closestPointOnSegment(px, py, a.x, a.y, b.x, b.y);
      const d = Math.hypot(px - pt.x, py - pt.y);
      if (d < minDist) {
        minDist = d;
        best = { x: pt.x, y: pt.y, segIndex: i };
      }
    }
    const dx = px - best.x;
    const dy = py - best.y;
    const nx = minDist > 0.0001 ? dx / minDist : 0;
    const ny = minDist > 0.0001 ? dy / minDist : -1;
    return {
      dist: minDist,
      closestX: best.x,
      closestY: best.y,
      nx,
      ny,
      segIndex: best.segIndex
    };
  }

  function checkCircleCollision(ax, ay, ar, bx, by, br) {
    const dx = ax - bx;
    const dy = ay - by;
    const sumR = ar + br;
    return dx * dx + dy * dy <= sumR * sumR;
  }

  function checkCircleRectCollision(cx, cy, cr, rx, ry, rw, rh) {
    const closestX = Math.max(rx, Math.min(cx, rx + rw));
    const closestY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy <= cr * cr;
  }

  function checkObstacleHit(ion, obstacle) {
    if (obstacle.type === 'rect') {
      return checkCircleRectCollision(ion.x, ion.y, ion.radius, obstacle.x, obstacle.y, obstacle.w, obstacle.h);
    }
    return checkCircleCollision(ion.x, ion.y, ion.radius, obstacle.x, obstacle.y, obstacle.radius);
  }

  function isOutsideBounds(ion, bounds = { minX: 20, maxX: 1260, minY: 56, maxY: 664 }) {
    return (
      ion.x < bounds.minX ||
      ion.x > bounds.maxX ||
      ion.y < bounds.minY ||
      ion.y > bounds.maxY
    );
  }

  function findReachedTarget(ion, targets) {
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (t.completed) continue;
      if (checkCircleCollision(ion.x, ion.y, ion.radius + 2, t.x, t.y, t.radius)) {
        if (!t.requiredCharge || t.requiredCharge === 0 || t.requiredCharge === ion.charge) {
          return t;
        }
      }
    }
    return null;
  }

  function findApproachingTarget(ion, targets, proximity = 185) {
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (t.completed) continue;
      const dist = Math.hypot(ion.x - t.x, ion.y - t.y);
      if (dist <= proximity) {
        return { target: t, dist };
      }
    }
    return null;
  }

  GQ.Collision = {
    closestPointOnSegment,
    distanceToTube,
    checkCircleCollision,
    checkCircleRectCollision,
    checkObstacleHit,
    isOutsideBounds,
    findReachedTarget,
    findApproachingTarget
  };
})(typeof window !== 'undefined' ? window : globalThis);
