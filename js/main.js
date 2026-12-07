/**
 * main.js
 * Application bootstrapper: initializes Storage, Audio, UI, and GondolaGame
 * once the DOM is ready.
 */
(function (global) {
  'use strict';

  const GQ = (global.GQ = global.GQ || {});

  function bootstrap() {
    const canvas = document.getElementById('game-canvas');
    if (!canvas) return;

    const storage = new GQ.StorageManager();
    const settings = storage.getSettings();
    const audio = new GQ.AudioManager(settings);
    const ui = new GQ.UIManager(storage, audio);
    const game = new GQ.GondolaGame(canvas, storage, audio, ui);

    GQ.instance = game;
    game.init();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(typeof window !== 'undefined' ? window : globalThis);
