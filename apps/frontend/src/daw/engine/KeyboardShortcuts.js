/**
 * KeyboardShortcuts — Global keyboard event handler for DAW.
 */

export function setupKeyboardShortcuts(dawStore, undoStore) {
  const handler = (e) => {
    const state = dawStore.getState();
    const undo = undoStore.getState();
    const target = e.target;

    // Don't handle shortcuts when typing in inputs
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
      return;
    }

    const isMod = e.metaKey || e.ctrlKey;

    switch (e.code) {
      case 'Space':
        e.preventDefault();
        state.setPlaying(!state.isPlaying);
        break;

      case 'KeyR':
        if (!isMod) {
          e.preventDefault();
          state.setRecording(!state.isRecording);
          if (!state.isPlaying) state.setPlaying(true);
        }
        break;

      case 'Enter':
      case 'NumpadEnter':
        e.preventDefault();
        state.setPlaying(false);
        state.returnToZero();
        break;

      case 'KeyZ':
        if (isMod && e.shiftKey) {
          e.preventDefault();
          undo.redo();
        } else if (isMod) {
          e.preventDefault();
          undo.undo();
        }
        break;

      case 'KeyD':
        if (isMod) {
          e.preventDefault();
          if (state.selectedClipId) {
            state.duplicateClip(state.selectedClipId);
          }
        }
        break;

      case 'Delete':
      case 'Backspace':
        if (!isMod) {
          e.preventDefault();
          if (state.selectedNoteIds.length > 0 && state.detailPanelClipId) {
            state.deleteSelectedNotes();
          } else if (state.selectedClipId) {
            state.deleteClip(state.selectedClipId);
          }
        }
        break;

      case 'KeyA':
        if (isMod) {
          e.preventDefault();
          // Select all clips in selected track
          const track = state.tracks.find((t) => t.id === state.selectedTrackId);
          if (track && track.clips.length > 0) {
            state.selectClip(track.clips[0].id);
          }
        }
        break;

      case 'Equal': // + key
      case 'NumpadAdd':
        e.preventDefault();
        state.setZoom(state.zoom + 0.25);
        break;

      case 'Minus': // - key
      case 'NumpadSubtract':
        e.preventDefault();
        state.setZoom(state.zoom - 0.25);
        break;

      case 'KeyM':
        if (!isMod && state.selectedTrackId) {
          e.preventDefault();
          state.toggleMute(state.selectedTrackId);
        }
        break;

      case 'KeyS':
        if (!isMod && state.selectedTrackId) {
          e.preventDefault();
          state.toggleSolo(state.selectedTrackId);
        }
        // Don't prevent Cmd+S — let application-level save handle it
        break;

      default:
        break;
    }
  };

  document.addEventListener('keydown', handler);

  // Return cleanup function
  return () => {
    document.removeEventListener('keydown', handler);
  };
}

export default setupKeyboardShortcuts;
