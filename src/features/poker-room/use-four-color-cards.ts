'use client';
import { useEffect, useState } from 'react';
import './four-color-cards.css';

const key = 'pf-four-color-cards';

export function useFourColorCards() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    try {
      setEnabled(localStorage.getItem(key) === '1');
    } catch {
      // A preferência ainda funciona durante a visita.
    }
  }, []);

  function toggle() {
    setEnabled(!enabled);
    try {
      localStorage.setItem(key, enabled ? '0' : '1');
    } catch {
      // A preferência ainda funciona durante a visita.
    }
  }

  return { enabled, toggle };
}
