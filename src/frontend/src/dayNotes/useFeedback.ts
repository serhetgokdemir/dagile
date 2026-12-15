import { useEffect, useState } from 'react';

export function useFeedback() {
  const [message, setMessage] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => {
      if (visible) setVisible(false);
      else setMessage(null);
    }, visible ? 2200 : 220);
    return () => window.clearTimeout(timer);
  }, [message, visible]);

  function show(text: string) {
    setMessage(text);
    setVisible(true);
  }

  return { message, visible, show, dismiss: () => setVisible(false), clear: () => setMessage(null) };
}
