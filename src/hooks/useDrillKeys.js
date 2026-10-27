import { useEffect } from 'react';

// Keyboard drilling: number keys pick a choice, Enter moves on from the feedback.
// Ctrl/Cmd+Enter submits written answers.
export default function useDrillKeys({ phase, choiceCount, onNext, onPick, onSubmit }) {
  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        onSubmit?.();
        return;
      }

      const target = event.target;
      const typing = Boolean(target) && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      const digit = Number(event.key);

      if (phase === 'reviewed') {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onNext?.();
        }
        return;
      }

      if (phase !== 'answering') return;

      if (event.key === 'Enter' && target?.tagName === 'INPUT') {
        event.preventDefault();
        onSubmit?.();
        return;
      }

      if (typing) return;

      const index = digit - 1;
      if (index >= 0 && index < choiceCount) {
        event.preventDefault();
        onPick?.(index);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, choiceCount, onNext, onPick, onSubmit]);
}