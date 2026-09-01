import { createContext } from 'react';

/**
 * Lets a mounted WebGL canvas tell its {@link Scene3D} wrapper that the first
 * frame is up, so the static fallback can cross-fade out.
 */
export const SceneReadyContext = createContext<() => void>(() => {});
