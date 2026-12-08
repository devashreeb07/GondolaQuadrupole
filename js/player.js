/**
 * player.js
 * Keyboard and mouse input controller with scroll prevention,
 * coordinate mapping, continuous sheave steering, and discrete valid action counting.
 */
(function (global) {
  'use strict';

  const GQ = (global.GQ = global.GQ || {});

  const MOVE_KEYS = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'
  ]);

  const PREVENT_SCROLL_KEYS = new Set([
    'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'
  ]);

  class PlayerController {
    constructor(canvas, handlers = {}) {
      this.canvas = canvas;
      this.handlers = handlers;
      this.heldKeys = new Set();
      this.isDragging = false;
      this.moveSpeed = 340;
      this._bound = false;

      this._onKeyDown = this._handleKeyDown.bind(this);
      this._onKeyUp = this._handleKeyUp.bind(this);
      this._onMouseDown = this._handleMouseDown.bind(this);
      this._onMouseMove = this._handleMouseMove.bind(this);
      this._onMouseUp = this._handleMouseUp.bind(this);
      this._onContextMenu = this._handleContextMenu.bind(this);
      this._onBlur = this._handleBlur.bind(this);
    }

    attach() {
      if (this._bound) return;
      this._bound = true;

      global.addEventListener('keydown', this._onKeyDown, { passive: false });
      global.addEventListener('keyup', this._onKeyUp);
      global.addEventListener('blur', this._onBlur);

      if (this.canvas) {
        this.canvas.addEventListener('mousedown', this._onMouseDown);
        global.addEventListener('mousemove', this._onMouseMove);
        global.addEventListener('mouseup', this._onMouseUp);
        this.canvas.addEventListener('contextmenu', this._onContextMenu);
      }
    }

    detach() {
      if (!this._bound) return;
      this._bound = false;

      global.removeEventListener('keydown', this._onKeyDown);
      global.removeEventListener('keyup', this._onKeyUp);
      global.removeEventListener('blur', this._onBlur);

      if (this.canvas) {
        this.canvas.removeEventListener('mousedown', this._onMouseDown);
        global.removeEventListener('mousemove', this._onMouseMove);
        global.removeEventListener('mouseup', this._onMouseUp);
        this.canvas.removeEventListener('contextmenu', this._onContextMenu);
      }
      this.heldKeys.clear();
      this.isDragging = false;
    }

    reset() {
      this.heldKeys.clear();
      this.isDragging = false;
    }

    _isPlaying() {
      return typeof this.handlers.isPlaying === 'function' ? this.handlers.isPlaying() : false;
    }

    _isPaused() {
      return typeof this.handlers.isPaused === 'function' ? this.handlers.isPaused() : false;
    }

    _isRestartable() {
      if (typeof this.handlers.isRestartable === 'function') {
        return this.handlers.isRestartable();
      }
      return this._isPlaying() || this._isPaused();
    }

    _toCanvasCoords(clientX, clientY) {
      if (!this.canvas) return { x: 640, y: 360 };
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = (this.canvas.width || 1280) / Math.max(1, rect.width);
      const scaleY = (this.canvas.height || 720) / Math.max(1, rect.height);
      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
      };
    }

    _handleKeyDown(e) {
      // Never intercept browser/OS modifier combinations such as Ctrl+R or Cmd+R
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (PREVENT_SCROLL_KEYS.has(e.code) && (this._isPlaying() || this._isPaused())) {
        e.preventDefault();
      }

      if (e.code === 'Escape' && !e.repeat && this.handlers.onEscapePressed && this.handlers.onEscapePressed()) {
        return;
      }

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (!e.repeat && this.handlers.onTogglePause) {
          this.handlers.onTogglePause();
        }
        return;
      }

      if (e.code === 'KeyM' && !e.repeat && this.handlers.onToggleSound) {
        this.handlers.onToggleSound();
        return;
      }

      if (e.code === 'KeyR' && !e.repeat && this._isRestartable()) {
        if (this.handlers.onRestart) this.handlers.onRestart();
        return;
      }

      if (!this._isPlaying()) return;

      if (MOVE_KEYS.has(e.code)) {
        const wasHeld = this.heldKeys.has(e.code);
        this.heldKeys.add(e.code);
        if (!e.repeat && !wasHeld && this.handlers.onMoveAction) {
          this.handlers.onMoveAction();
        }
        return;
      }

      if (e.repeat) return;

      if (e.code === 'Space' && this.handlers.onSwitchPolarity) {
        this.handlers.onSwitchPolarity();
      } else if (e.code === 'KeyF' && this.handlers.onToggleField) {
        this.handlers.onToggleField();
      } else if (e.code === 'KeyE' && this.handlers.onActivateBoost) {
        this.handlers.onActivateBoost();
      }
    }

    _handleKeyUp(e) {
      this.heldKeys.delete(e.code);
    }

    _handleBlur() {
      this.heldKeys.clear();
      this.isDragging = false;
    }

    _handleContextMenu(e) {
      if (this._isPlaying()) {
        e.preventDefault();
        if (this.handlers.onToggleField) {
          this.handlers.onToggleField();
        }
      }
    }

    _handleMouseDown(e) {
      if (!this._isPlaying()) return;
      if (e.button === 0) {
        this.isDragging = true;
        const pt = this._toCanvasCoords(e.clientX, e.clientY);
        if (this.handlers.onCanvasClickMove) {
          this.handlers.onCanvasClickMove(pt.x, pt.y);
        }
      }
    }

    _handleMouseMove(e) {
      if (!this._isPlaying() || !this.isDragging) return;
      const pt = this._toCanvasCoords(e.clientX, e.clientY);
      if (this.handlers.onCanvasDrag) {
        this.handlers.onCanvasDrag(pt.x, pt.y);
      }
    }

    _handleMouseUp() {
      this.isDragging = false;
    }

    update(dt, quadrupole) {
      if (!this._isPlaying() || !quadrupole) return;
      let dx = 0;
      let dy = 0;
      if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) dx -= 1;
      if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) dx += 1;
      if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) dy -= 1;
      if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) dy += 1;

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        quadrupole.nudge((dx / len) * this.moveSpeed * dt, (dy / len) * this.moveSpeed * dt);
      }
    }
  }

  GQ.PlayerController = PlayerController;
})(typeof window !== 'undefined' ? window : globalThis);
